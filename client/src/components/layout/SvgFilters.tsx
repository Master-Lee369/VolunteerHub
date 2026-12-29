/**
 * Subtle SVG displacement filter for the distressed Oswald display headline edge.
 */
export function SvgFilters() {
  return (
    <svg className="sr-only" aria-hidden="true" width="0" height="0">
      <defs>
        <filter id="rough-edge">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.045"
            numOctaves="3"
            result="noise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale="2.2"
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>
      </defs>
    </svg>
  );
}
