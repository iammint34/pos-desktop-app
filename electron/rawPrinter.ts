/**
 * Raw Printer - Send raw bytes directly to printer
 * Uses PowerShell script to send ESC/POS data to Windows printers
 */

import { exec } from 'child_process';
import { promisify } from 'util';
import * as fs from 'fs';
import * as path from 'path';
import { app } from 'electron';
import { fileURLToPath } from 'url';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const execAsync = promisify(exec);

export interface RawPrintResult {
  success: boolean;
  error?: string;
}

/**
 * Get the path to the PowerShell script
 * In development, it's in the electron folder
 * In production, it's bundled with the app
 */
function getScriptPath(): string {
  // Try multiple locations
  const possiblePaths = [
    // Development: electron folder
    path.join(__dirname, 'raw-print.ps1'),
    // Development: project root electron folder
    path.join(process.cwd(), 'electron', 'raw-print.ps1'),
    // Production: resources folder
    path.join(process.resourcesPath || '', 'raw-print.ps1'),
    // Production: app folder
    path.join(app.getAppPath(), 'electron', 'raw-print.ps1'),
    path.join(app.getAppPath(), 'raw-print.ps1'),
  ];

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p;
    }
  }

  // If not found, create it in temp and return that path
  const tempScript = path.join(app.getPath('temp'), 'raw-print.ps1');
  if (!fs.existsSync(tempScript)) {
    fs.writeFileSync(tempScript, getPowerShellScript());
  }
  return tempScript;
}

/**
 * Embedded PowerShell script for raw printing
 */
function getPowerShellScript(): string {
  return `param(
    [Parameter(Mandatory=$true)]
    [string]$PrinterName,

    [Parameter(Mandatory=$true)]
    [string]$FilePath
)

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public class RawPrinter {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.drv", EntryPoint = "ClosePrinter", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

    [DllImport("winspool.drv", EntryPoint = "EndDocPrinter", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartPagePrinter", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "EndPagePrinter", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "WritePrinter", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

    public static bool SendBytesToPrinter(string printerName, byte[] bytes) {
        IntPtr hPrinter = IntPtr.Zero;
        DOCINFOA di = new DOCINFOA();
        di.pDocName = "Raw Document";
        di.pDataType = "RAW";

        if (!OpenPrinter(printerName.Normalize(), out hPrinter, IntPtr.Zero)) {
            return false;
        }

        if (!StartDocPrinter(hPrinter, 1, di)) {
            ClosePrinter(hPrinter);
            return false;
        }

        if (!StartPagePrinter(hPrinter)) {
            EndDocPrinter(hPrinter);
            ClosePrinter(hPrinter);
            return false;
        }

        IntPtr pUnmanagedBytes = Marshal.AllocCoTaskMem(bytes.Length);
        Marshal.Copy(bytes, 0, pUnmanagedBytes, bytes.Length);

        int written;
        bool success = WritePrinter(hPrinter, pUnmanagedBytes, bytes.Length, out written);

        Marshal.FreeCoTaskMem(pUnmanagedBytes);
        EndPagePrinter(hPrinter);
        EndDocPrinter(hPrinter);
        ClosePrinter(hPrinter);

        return success;
    }
}
'@

try {
    $bytes = [System.IO.File]::ReadAllBytes($FilePath)
    $result = [RawPrinter]::SendBytesToPrinter($PrinterName, $bytes)

    if ($result) {
        Write-Output "PRINT_SUCCESS"
        exit 0
    } else {
        Write-Error "Failed to send data to printer"
        exit 1
    }
} catch {
    Write-Error $_.Exception.Message
    exit 1
}`;
}

/**
 * Send raw data to printer using Windows raw printing
 */
export async function sendRawToPrinter(
  printerName: string,
  data: Buffer
): Promise<RawPrintResult> {
  const tempDir = app.getPath('temp');
  const timestamp = Date.now();
  const tempDataFile = path.join(tempDir, `thermal-print-${timestamp}.bin`);

  try {
    // Write raw data to temp file
    fs.writeFileSync(tempDataFile, data);
    console.log(`Raw data written to: ${tempDataFile} (${data.length} bytes)`);

    // Get script path (will create if needed)
    const scriptPath = getScriptPath();
    console.log(`Using PowerShell script: ${scriptPath}`);

    // Execute PowerShell script
    const psCommand = `powershell -ExecutionPolicy Bypass -File "${scriptPath}" -PrinterName "${printerName}" -FilePath "${tempDataFile}"`;

    console.log(`Sending to printer: ${printerName}`);
    const { stdout, stderr } = await execAsync(psCommand, { timeout: 30000 });

    if (stderr) {
      console.error('PowerShell stderr:', stderr);
    }

    console.log('PowerShell output:', stdout.trim());

    if (stdout.includes('PRINT_SUCCESS')) {
      return { success: true };
    } else {
      return { success: false, error: 'Print failed - check printer connection' };
    }
  } catch (error) {
    console.error('Raw print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  } finally {
    // Clean up temp file
    try {
      if (fs.existsSync(tempDataFile)) {
        fs.unlinkSync(tempDataFile);
      }
    } catch (e) {
      // Ignore cleanup errors
    }
  }
}

/**
 * Test if raw printing is available for a printer
 */
export async function testRawPrint(printerName: string): Promise<RawPrintResult> {
  // Send a simple test: initialize + line feed + text + cut
  const testData = Buffer.concat([
    Buffer.from([0x1b, 0x40]), // Initialize
    Buffer.from([0x1b, 0x61, 0x01]), // Center align
    Buffer.from('=== RAW PRINT TEST ===\n', 'utf-8'),
    Buffer.from('If you see this, ESC/POS\n', 'utf-8'),
    Buffer.from('raw printing is working!\n', 'utf-8'),
    Buffer.from([0x1b, 0x64, 0x04]), // Feed 4 lines
    Buffer.from([0x1d, 0x56, 0x01]), // Partial cut
    Buffer.from([0x1b, 0x70, 0x00, 0x19, 0xfa]), // Open cash drawer
  ]);

  return sendRawToPrinter(printerName, testData);
}
