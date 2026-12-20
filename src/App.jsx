import './App.css'

import { resolvePage, useRoute } from './lib/router'
import { useSeo } from './hooks/useSeo'
import Header              from './components/Header'
import Hero                from './components/Hero'
import FeaturedPublications from './components/FeaturedPublications'
import PhotosSection        from './components/photos/PhotosSection'
import AboutAuthor         from './components/AboutAuthor'
import Quote               from './components/Quote'
import Footer              from './components/Footer'

import PoetryPage          from './pages/PoetryPage'
import StoriesPage         from './pages/StoriesPage'
import NovelsPage           from './pages/NovelsPage'
import ArticlesPage        from './pages/ArticlesPage'
import PhotosPage          from './pages/PhotosPage'
import AdminPage           from './pages/AdminPage'
import PublicationPage     from './pages/PublicationPage'
import SearchPage          from './pages/SearchPage'
import AboutPage           from './pages/AboutPage'

/**
 * Simple client-side router (see src/lib/router.js).
 * - /                     Homepage
 * - /poetry               Poetry page
 * - /stories              Stories page
 * - /novels               Novels page
 * - /articles             Articles page
 * - /photos               Photos (photography) page
 * - /about                About the author page
 * - /admin                Admin area (login gate → dashboard)
 * - /publication/<slug>   Single publication detail page
 * - /search?q=…           Search results page
 *
 * Each page is a real URL so search engines can index it individually.
 *
 * Homepage section order (per wireframe spec):
 *   01  Header / Navigation    — fixed, 76px
 *   02  Hero Banner            — 460px desktop
 *   03  Featured Publications  — 2 best-rated / most recently updated per type
 *   04  Photos                 — author-curated gallery preview
 *   05  About the Author
 *   06  Literary Quote         — 180px
 *   07  Footer
 */
function HomePage() {
  useSeo({
    title: 'Ananda Lipies | Bengali Poems, Stories, Novels & Articles by Ananda Manna',
    description:
      'Explore the literary world of Ananda Manna through Bengali poetry, short stories, novels, articles and photography. Discover words, emotions and stories that stay with you.',
    keywords:
      'Ananda Lipies, Ananda Manna, আনন্দ লিপি, আনন্দ মান্না, Bengali literature, বাংলা সাহিত্য, Bengali poems, বাংলা কবিতা, Bengali stories, বাংলা গল্প, Bengali novels, বাংলা উপন্যাস, Bengali articles, প্রবন্ধ, Bangla kobita, Bangla golpo',
    path: '/',
  })

  return (
    <>
      <Header />

      <main id="main-content">
        {/* 02 — Hero Banner */}
        <Hero />

        {/* 03 — Featured Publications */}
        <FeaturedPublications />

        {/* 04 — Photos */}
        <PhotosSection />

        {/* 05 — About the Author */}
        <AboutAuthor />

        {/* 06 — Literary Quote */}
        <Quote />
      </main>

      {/* 07 — Footer */}
      <Footer />
    </>
  )
}

function App() {
  const { path } = useRoute()
  const { page } = resolvePage(path)

  if (page === 'poetry') return <PoetryPage />
  if (page === 'stories') return <StoriesPage />
  if (page === 'novels') return <NovelsPage />
  if (page === 'articles') return <ArticlesPage />
  if (page === 'photos') return <PhotosPage />
  if (page === 'admin') return <AdminPage />
  if (page === 'publication') return <PublicationPage />
  if (page === 'search') return <SearchPage />
  if (page === 'about') return <AboutPage />
  return <HomePage />
}

export default App
