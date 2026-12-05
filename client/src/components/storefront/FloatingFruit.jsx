const FRUIT_SOURCES = {
  strawberry: '/hero-fruits/strawberry.png',
  orange: '/hero-fruits/orange-slice.png',
  mango: '/hero-fruits/mango-pieces.png',
  berries: '/hero-fruits/berries.png',
  leaves: '/hero-fruits/leaves.png',
};

const ANIMATION_CLASSES = {
  vertical: 'animate-float-vertical',
  rotate: 'animate-float-rotate',
  diagonal: 'animate-float-diagonal',
  sway: 'animate-sway-gentle',
};

export default function FloatingFruit({
  fruit = 'leaves',
  animation = 'vertical',
  duration,
  delay = '0s',
  className = '',
  imgClassName = '',
}) {
  const src = FRUIT_SOURCES[fruit] || FRUIT_SOURCES.leaves;
  const animClass = ANIMATION_CLASSES[animation] || ANIMATION_CLASSES.vertical;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-0 select-none ${className}`}
    >
      <img
        src={src}
        alt=""
        aria-hidden="true"
        loading="lazy"
        draggable={false}
        className={`${animClass} h-full w-full object-contain drop-shadow-sm ${imgClassName}`}
        style={{
          animationDelay: delay,
          ...(duration ? { animationDuration: duration } : {}),
        }}
      />
    </div>
  );
}
