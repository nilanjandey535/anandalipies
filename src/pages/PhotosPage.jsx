import Header from '../components/Header'
import Footer from '../components/Footer'
import PhotosGallery from '../components/photos/PhotosGallery'
import { breadcrumbJsonLd, useSeo } from '../hooks/useSeo'

/**
 * Photos Page
 *
 * Layout:
 * 01 Header
 * 02 Photos Gallery (hero, filters, masonry grid, lightbox)
 * 03 Footer
 */
export default function PhotosPage() {
  useSeo({
    title: 'Photography Gallery (আলোকচিত্র) | Ananda Lipies',
    description:
      'Browse the photography gallery of Ananda Lipies — imagery that complements the words. Explore the আলোকচিত্র collection.',
    keywords:
      'photography, আলোকচিত্র, photo gallery, ছবি, Ananda Lipies photos, Bengali author photography, literary photography',
    path: '/photos',
    jsonLd: breadcrumbJsonLd('Photos', '/photos'),
  })

  return (
    <>
      <Header />

      <main id="main-content">
        {/* 02 — Photos Gallery */}
        <PhotosGallery />
      </main>

      <Footer />
    </>
  )
}
