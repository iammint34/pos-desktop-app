import { useState, useEffect } from 'react';
import { ShoppingBag } from 'lucide-react';

interface AdvertisementCarouselProps {
  images: string[];
  intervalSeconds: number;
  accentColor: string;
}

export default function AdvertisementCarousel({
  images,
  intervalSeconds,
  accentColor,
}: AdvertisementCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);

  useEffect(() => {
    if (images.length <= 1) return;

    const interval = setInterval(() => {
      setIsTransitioning(true);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % images.length);
        setIsTransitioning(false);
      }, 500);
    }, intervalSeconds * 1000);

    return () => clearInterval(interval);
  }, [images.length, intervalSeconds]);

  // If no images, show default welcome message
  if (images.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center text-white">
        <div
          className="w-32 h-32 rounded-full flex items-center justify-center mb-8"
          style={{ backgroundColor: accentColor }}
        >
          <ShoppingBag className="w-16 h-16" />
        </div>
        <h2 className="text-5xl font-bold mb-4">Welcome!</h2>
        <p className="text-2xl text-white/70">
          We're happy to serve you today
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {/* Image */}
      <div
        className={`absolute inset-0 flex items-center justify-center transition-opacity duration-500 ${
          isTransitioning ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <img
          src={images[currentIndex]}
          alt={`Advertisement ${currentIndex + 1}`}
          className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
        />
      </div>

      {/* Dots indicator */}
      {images.length > 1 && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
          {images.map((_, index) => (
            <button
              key={index}
              onClick={() => setCurrentIndex(index)}
              className={`w-3 h-3 rounded-full transition-all ${
                index === currentIndex
                  ? 'w-8'
                  : 'bg-white/30 hover:bg-white/50'
              }`}
              style={{
                backgroundColor:
                  index === currentIndex ? accentColor : undefined,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
