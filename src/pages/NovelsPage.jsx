import { useState, useCallback } from 'react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import NovelsHero from '../components/novels/NovelsHero'
import FeaturedNovels from '../components/novels/FeaturedNovels'
import NovelLibrary from '../components/novels/NovelLibrary'
import NovelModal from '../components/novels/NovelModal'
import { usePublicationsByType } from '../hooks/usePublicationsByType'
import { breadcrumbJsonLd, useSeo } from '../hooks/useSeo'

/**
 * Novels Page
 *
 * Layout:
 * 01 Header
 * 02 Novels Hero
 * 03 Featured Novels
 * 04 Novel Library (search, filters, pagination)
 * 05 Novel Details, Chapters & Reader Modal
 * 06 Footer
 *
 * Modal state is managed here so the library keeps its filters
 * and scroll position while a novel is open.
 */

export default function NovelsPage() {
  useSeo({
    title: 'Bengali Novels (বাংলা উপন্যাস) | Ananda Lipies',
    description:
      'Read Bengali novels by Ananda Manna — chapter by chapter, in Bangla. Explore the collection of বাংলা উপন্যাস on Ananda Lipies.',
    keywords:
      'Bengali novels, Bangla uponyash, বাংলা উপন্যাস, উপন্যাস, Bangla novel online, read Bengali novels, Ananda Manna novels, আনন্দ মান্নার উপন্যাস',
    path: '/novels',
    jsonLd: breadcrumbJsonLd('Novels', '/novels'),
  })

  const [openNovel, setOpenNovel] = useState(null)
  const { publications, error } = usePublicationsByType('novel')

  const handleOpenNovel = useCallback((novel) => {
    setOpenNovel(novel)
  }, [])

  const handleCloseNovel = useCallback(() => {
    setOpenNovel(null)
  }, [])

  const handleSelectNovel = useCallback((novel) => {
    setOpenNovel(novel)
  }, [])

  return (
    <>
      <Header />

      <main id="main-content">
        {/* 02 — Novels Hero */}
        <NovelsHero publications={publications} />

        {/* 03 — Featured Novels */}
        <FeaturedNovels publications={publications} onOpenNovel={handleOpenNovel} />

        {/* 04 — Novel Library */}
        <NovelLibrary publications={publications} error={error} onOpenNovel={handleOpenNovel} />
      </main>

      {/* 05 — Novel Details, Chapters & Reader Modal */}
      <NovelModal
        novel={openNovel}
        novels={publications}
        onClose={handleCloseNovel}
        onSelectNovel={handleSelectNovel}
      />

      <Footer />
    </>
  )
}
