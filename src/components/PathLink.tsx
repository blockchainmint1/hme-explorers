import { Link, type LinkProps } from "@tanstack/react-router";

/**
 * Link to an already-built internal path ("/txc/mempool"). Chain navigation
 * is driven by the chain registry, so these paths are data, not literals;
 * the router resolves them at runtime exactly like a typed `to`.
 */
export function PathLink({
  path,
  className,
  activeClassName,
  exact = false,
  onClick,
  children,
  ...rest
}: {
  path: string;
  className?: string;
  activeClassName?: string;
  exact?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
  "aria-label"?: string;
  "aria-current"?: "page" | undefined;
}) {
  return (
    <Link
      to={path as LinkProps["to"]}
      className={className}
      activeProps={activeClassName ? { className: activeClassName } : undefined}
      activeOptions={{ exact }}
      onClick={onClick}
      {...rest}
    >
      {children}
    </Link>
  );
}
