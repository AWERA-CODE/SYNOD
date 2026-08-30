export function PixelLogo({ size = 'small' }: { size?: 'small' | 'large' }) {
  return <span className={`pixel-logo pixel-logo-${size}`} aria-label="SYNOD logo"><span className="pixel-logo-mark">&lt; &gt;</span></span>;
}
