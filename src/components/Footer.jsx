import logoImg from '../assets/logo.png'
import Link from './Link'
import './Footer.css'

const quickLinks = [
  { label: 'Home',        href: '/'          },
  { label: 'Poetry',      href: '/poetry'    },
  { label: 'Stories',     href: '/stories'   },
  { label: 'Novels',      href: '/novels'    },
  { label: 'Articles',    href: '/articles'  },
  { label: 'Photography', href: '/photos'    },
  { label: 'About',       href: '/about'     },
]

const socialLinks = [
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/share/1A22JB7PNX/',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
      </svg>
    ),
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/anandalipies?utm_source=qr&evlk=Zm1pY3M0ZjZqNWY2',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    label: 'YouTube',
    href: 'https://youtube.com/@anandalipies?si=7VDuR2Wxe96Fl811',
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58 2.78 2.78 0 0 0 1.95 1.95C5.12 20 12 20 12 20s6.88 0 8.59-.47a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
        <polygon points="9.75 15.02 15.5 12 9.75 8.98 9.75 15.02" />
      </svg>
    ),
  },
]

/* ---- Contact details — replace these values with the real phone/email ---- */
const contact = {
  phoneDisplay: '+91 95936 74922',
  phoneHref: 'tel:+919593674922',
  whatsappHref: 'https://wa.me/919593674922',
  email: 'anandalipies2001@gmail.com',
}

const contactLinks = [
  {
    label: contact.phoneDisplay,
    aria: `Call ${contact.phoneDisplay}`,
    href: contact.phoneHref,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" />
      </svg>
    ),
  },
  {
    label: 'WhatsApp',
    aria: `Chat on WhatsApp — ${contact.phoneDisplay}`,
    href: contact.whatsappHref,
    external: true,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413" />
      </svg>
    ),
  },
  {
    label: contact.email,
    aria: `Email ${contact.email}`,
    href: `mailto:${contact.email}`,
    icon: (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
      </svg>
    ),
  },
]

export default function Footer() {
  return (
    <footer className="footer" role="contentinfo" aria-label="Site footer">
      <div className="container">

        {/* ============================================================
            TOP: Four-column grid
            ============================================================ */}
        <div className="footer__top">

          {/* ---- Column 1: Brand ---- */}
          <div className="footer__brand">
            <Link to="/" className="footer__logo-link" aria-label="Ananda Lipies — Go to homepage">
              <div className="footer__logo-mark">
                <img
                  src={logoImg}
                  alt="Ananda Lipies logo — golden feather quill"
                  width="40"
                  height="40"
                  className="footer__logo-img"
                />
              </div>
              <span className="footer__brand-name">ANANDA LIPIES</span>
            </Link>
            <p className="footer__tagline">Words That Keep Emotions Alive</p>
            <p className="footer__by">By Ananda Manna</p>
          </div>

          {/* ---- Column 2: Quick Links ---- */}
          <nav className="footer__col" aria-labelledby="footer-links-heading">
            <h2 id="footer-links-heading" className="footer__col-title">Quick Links</h2>
            <ul className="footer__links">
              {quickLinks.map(link => (
                <li key={link.href}>
                  <Link to={link.href} className="footer__link">{link.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          {/* ---- Column 3: Social Media ---- */}
          <div className="footer__col" aria-labelledby="footer-social-heading">
            <h2 id="footer-social-heading" className="footer__col-title">Social Media</h2>
            <ul className="footer__social-list">
              {socialLinks.map(s => (
                <li key={s.label}>
                  <a
                    href={s.href}
                    className="footer__social-item"
                    aria-label={s.label}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <span className="footer__social-icon">{s.icon}</span>
                    <span className="footer__social-label">{s.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* ---- Column 4: Contact ---- */}
          <div className="footer__col footer__contact" aria-labelledby="footer-contact-heading">
            <h2 id="footer-contact-heading" className="footer__col-title">Contact</h2>
            <ul className="footer__social-list">
              {contactLinks.map(c => (
                <li key={c.label}>
                  <a
                    href={c.href}
                    className="footer__social-item"
                    aria-label={c.aria}
                    {...(c.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                  >
                    <span className="footer__social-icon">{c.icon}</span>
                    <span className="footer__social-label">{c.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>

        </div>{/* /footer__top */}

        {/* ============================================================
            BOTTOM BAR
            ============================================================ */}
        <div className="footer__bottom">
          <p className="footer__copy">
            &copy; 2026 ANANDA LIPIES. All Rights Reserved.
          </p>
          <nav className="footer__bottom-links" aria-label="Legal links">
            <a href="#privacy" className="footer__bottom-link">Privacy Policy</a>
            <span className="footer__bottom-sep" aria-hidden="true" />
            <a href="#terms"   className="footer__bottom-link">Terms of Use</a>
          </nav>
        </div>

      </div>
    </footer>
  )
}
