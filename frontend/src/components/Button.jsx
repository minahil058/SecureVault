import { Link } from 'react-router-dom';

function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  icon: Icon,
  to,
  type = 'button',
  disabled = false,
  className = '',
  onClick,
  ...rest
}) {
  const classes = [
    'sv-btn',
    `sv-btn-${variant}`,
    `sv-btn-${size}`,
    fullWidth ? 'sv-btn-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const content = (
    <>
      {Icon && <Icon size={size === 'sm' ? 15 : 17} aria-hidden="true" />}
      <span>{children}</span>
    </>
  );

  if (to) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      className={classes}
      {...rest}
    >
      {content}
    </button>
  );
}

export default Button;
