import { useState, useCallback } from 'react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import ArticlesHero from '../components/articles/ArticlesHero'
import FeaturedArticles from '../components/articles/FeaturedArticles'
import ArticleLibrary from '../components/articles/ArticleLibrary'
import ArticleModal from '../components/articles/ArticleModal'
import { usePublicationsByType } from '../hooks/usePublicationsByType'
import { breadcrumbJsonLd, useSeo } from '../hooks/useSeo'

/**
 * Articles Page
 *
 * Layout:
 * 01 Header
 * 02 Articles Hero
 * 03 Featured Articles
 * 04 Article Library (search, filters, pagination)
 * 05 Article Details & Reading Modal
 * 06 Footer
 *
 * Modal state is managed here. Closing the modal keeps the
 * reader at the same scroll position in the library.
 */

export default function ArticlesPage() {

  useSeo({
    title: 'Bengali Articles & Essays (বাংলা প্রবন্ধ) | Ananda Lipies',
    description:
      'Read Bengali articles and essays by Ananda Manna on life, thoughts and experience. Explore প্রবন্ধ on Ananda Lipies.',
    keywords:
      'Bengali articles, Bangla probondho, বাংলা প্রবন্ধ, প্রবন্ধ, Bengali essays, Ananda Manna articles, আনন্দ মান্নার প্রবন্ধ',
    path: '/articles',
    jsonLd: breadcrumbJsonLd('Articles', '/articles'),
  })

  const [openArticle, setOpenArticle] = useState(null)
  const { publications, error } = usePublicationsByType('article')

  const handleOpenArticle = useCallback((article) => {
    setOpenArticle(article)
  }, [])

  const handleCloseArticle = useCallback(() => {
    setOpenArticle(null)
  }, [])

  const handleSelectArticle = useCallback((article) => {
    setOpenArticle(article)
  }, [])

  return (
    <>
      <Header />

      <main id="main-content">

        {/* 02 — Articles Hero */}
        <ArticlesHero publications={publications} />

        {/* 03 — Featured Articles */}
        <FeaturedArticles publications={publications} onOpenArticle={handleOpenArticle} />

        {/* 04 — Article Library */}
        <ArticleLibrary publications={publications} error={error} onOpenArticle={handleOpenArticle} />

      </main>

      {/* 05 — Article Details & Reading Modal */}
      <ArticleModal
        article={openArticle}
        articles={publications}
        onClose={handleCloseArticle}
        onSelectArticle={handleSelectArticle}
      />

      <Footer />
    </>
  )
}
