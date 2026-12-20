import { useState, useCallback } from 'react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import StoriesHero from '../components/stories/StoriesHero'
import FeaturedStories from '../components/stories/FeaturedStories'
import StoryCollection from '../components/stories/StoryCollection'
import StoryModal from '../components/stories/StoryModal'
import { usePublicationsByType } from '../hooks/usePublicationsByType'
import { breadcrumbJsonLd, useSeo } from '../hooks/useSeo'

/**
 * Stories Page
 *
 * Layout:
 * 01 Header
 * 02 Stories Hero
 * 03 Featured Stories
 * 04 Story Collection (search, filters, pagination)
 * 05 Story Details & Reading Modal
 * 06 Footer
 *
 * Modal state is managed here. Closing the modal keeps the
 * reader at the same scroll position in the collection.
 */

export default function StoriesPage() {

  useSeo({
    title: 'Bengali Short Stories (বাংলা গল্প) | Ananda Lipies',
    description:
      'Read Bengali short stories by Ananda Manna — emotional and thought-provoking Bangla golpo. Discover original বাংলা গল্প on Ananda Lipies.',
    keywords:
      'Bengali short stories, Bangla golpo, বাংলা গল্প, ছোটগল্প, Bangla kahini, Bengali stories online, Ananda Manna stories, আনন্দ মান্নার গল্প',
    path: '/stories',
    jsonLd: breadcrumbJsonLd('Stories', '/stories'),
  })

  const [openStory, setOpenStory] = useState(null)
  const { publications, error } = usePublicationsByType('story')

  const handleOpenStory = useCallback((story) => {
    setOpenStory(story)
  }, [])

  const handleCloseStory = useCallback(() => {
    setOpenStory(null)
  }, [])

  const handleSelectStory = useCallback((story) => {
    setOpenStory(story)
  }, [])

  return (
    <>
      <Header />

      <main id="main-content">

        {/* 02 — Stories Hero */}
        <StoriesHero />

        {/* 03 — Featured Stories */}
        <FeaturedStories publications={publications} onOpenStory={handleOpenStory} />

        {/* 04 — Story Collection */}
        <StoryCollection publications={publications} error={error} onOpenStory={handleOpenStory} />

      </main>

      {/* 05 — Story Details & Reading Modal */}
      <StoryModal
        story={openStory}
        onClose={handleCloseStory}
        stories={publications}
        onSelectStory={handleSelectStory}
      />

      <Footer />
    </>
  )
}
