import { navigate } from '../lib/router'

/**
 * In-app link. Renders a real <a href> so crawlers can follow it and readers can
 * middle-click / open in a new tab, but intercepts plain left-clicks to route
 * on the client without a full page reload.
 */
export default function Link({ to, onClick, children, ...rest }) {
  function handleClick(event) {
    onClick?.(event)
    if (event.defaultPrevented) return
    // Let the browser handle modified clicks and non-left buttons as usual.
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return
    }
    event.preventDefault()
    navigate(to)
  }

  return (
    <a href={to} onClick={handleClick} {...rest}>
      {children}
    </a>
  )
}
