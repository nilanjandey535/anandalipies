
import { useState, useCallback } from 'react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import PoetryHero from '../components/poetry/PoetryHero'

import BookLibrary from '../components/poetry/BookLibrary'
import BookModal from '../components/poetry/BookModal'
import { usePublicationsByType } from '../hooks/usePublicationsByType'
import { breadcrumbJsonLd, useSeo } from '../hooks/useSeo'

/**
 * Poetry Page
 *
 * Layout:
 * 01 Header
 * 02 Poetry Hero
 * 03 Book Library
 * 04 Book Modal (details + reader)
 * 05 Footer
 *
 * Modal state is managed here.
 */

export default function PoetryPage() {

  useSeo({
    title: 'Bengali Poetry (বাংলা কবিতা) | Ananda Lipies',
    description:
      'Read Bengali poems by Ananda Manna — romantic, reflective and emotional poetry in Bangla. Explore the full collection of বাংলা কবিতা on Ananda Lipies.',
    keywords:
      'Bengali poetry, Bangla kobita, বাংলা কবিতা, কবিতা, Bangla poem, Bengali poems online, romantic Bengali poetry, প্রেমের কবিতা, Ananda Manna poems, আনন্দ মান্নার কবিতা',
    path: '/poetry',
    jsonLd: breadcrumbJsonLd('Poetry', '/poetry'),
  })

  const [openBook, setOpenBook] = useState(null)
  const { publications, error } = usePublicationsByType('poem')

  // Open selected book
  const handleOpenBook = useCallback((book) => {
    setOpenBook(book)
  }, [])

  // Close book modal
  const handleCloseBook = useCallback(() => {
    setOpenBook(null)
  }, [])

  // Switch to a related book
  const handleSelectBook = useCallback((book) => {
    setOpenBook(book)
  }, [])

  return (
    <>
      <Header />

      <main id="main-content">

        {/* 01 — Poetry Hero */}
        <PoetryHero publications={publications} />

        {/* 02 — Book Library */}
        <BookLibrary
          initialBooks={publications}
          error={error}
          isAuthor={false}
          onOpenBook={handleOpenBook}
        />

      </main>

      {/* 03 — Book Modal (details + reader) */}
      <BookModal
        book={openBook}
        onClose={handleCloseBook}
        books={publications}
        onSelectBook={handleSelectBook}
      />

      <Footer />
    </>
  )
}
