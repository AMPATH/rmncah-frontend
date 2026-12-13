import logo from '../../assets/ampath-logo.png';

// The AMPATH logo in its own colours. On the blue bars it sits on a small white card, since its
// blue would not show against the blue.
function AmpathLogo({ height = 22 }: { height?: number }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: '4px 8px',
        borderRadius: 6,
        background: '#ffffff',
        lineHeight: 0,
      }}
    >
      <img src={logo} alt="AMPATH" height={height} style={{ height, width: 'auto', display: 'block' }} />
    </span>
  );
}

export default AmpathLogo;
