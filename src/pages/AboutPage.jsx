import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'

import Header from '../components/Header'
import Footer from '../components/Footer'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { SITE_URL, useSeo } from '../hooks/useSeo'

import aboutHeroImg from '../assets/about.png'
import authorImg from '../assets/author.jpeg'
import './AboutPage.css'

/* =========================================================
   BILINGUAL COPY
   The letter is authored in English (primary) and Bengali
   (secondary); the reader picks a language and the whole
   reading column cross-fades between the two.
   ========================================================= */
const LETTER = {
  en: {
    dir: 'en',
    paragraphs: [
      'My literary odyssey commenced on 31st December 2020, marking the inception of an enduring journey through the boundless realms of words, imagination, and emotions. Initially, my literary pursuits were nurtured by an ardent fascination with mellifluous expressions of love, romantic idealism, poetry, and fictional narratives. My early compositions were imbued with the tenderness of affection, the euphoria of profound love, and the ethereal beauty of emotional intimacy. However, five years later, an unforeseen betrayal culminated in profound disillusionment, shattering my faith and irrevocably transforming my perception of human relationships and existence. This poignant experience became an unprecedented turning point in my creative consciousness, compelling me to perceive life through an entirely different literary perspective. The anguish of deception, the desolation of separation, and the ensuing solitude gradually metamorphosed into inexhaustible sources of introspection, contemplation, and creative inspiration. By traversing the innumerable vicissitudes of life, I discovered unfamiliar dimensions of self-realisation, wherein the ineffable intricacies of human sentiments found their profoundest expression through my pen.',
      'Holding a Master of Science (M.Sc.) in Geography, my literary endeavours encompass poetry, short stories, novels, and evocative narratives. To me, writing transcends the conventional confines of linguistic expression; it represents an intimate communion between consciousness, imagination, and the unfathomable depths of the human soul. I do not merely inscribe words upon a page; I endeavour to immortalise the ineffable complexities of my innermost consciousness through the eloquence of emotions. I believe that certain sentiments remain beyond the boundaries of articulation, yet acquire an enduring existence through the delicate touch of a pen. To my cherished readers, I invite you to transcend the literal dimensions of words, contemplate the unspoken sentiments, and unravel the profound narratives concealed within the interstices of silence.',
    ],
    closing: 'To each and every one of my Cherished Readers, I extend an inexhaustible expression of warmth love, unconditional affection, and heartfelt gratitude, emanating from the deepest core of my heart...',
    signOff: 'With Words & Emotions,',
    signName: 'ANANDA MANNA',
    signRole: 'Founder & Author – Ananda Lipies',
    tagline: 'Where Words Become Emotions.',
  },
  bn: {
    dir: 'bn',
    paragraphs: [
      'আমার সাহিত্যিক পথচলার শুভারম্ভ ৩১শে ডিসেম্বর, ২০২০। শব্দ, কল্পনা ও অনুভূতির অসীম জগতে সেদিনই সূচিত হয়েছিল এক অন্তহীন অভিযাত্রা। সূচনালগ্নে প্রেমের মাধুর্যময় অভিব্যক্তি, রোমান্টিক ভাবাদর্শ, কবিতার অনুরণন এবং কাল্পনিক আখ্যানের প্রতি এক দুর্নিবার আকর্ষণ থেকেই আমার লেখনী প্রাণের স্পন্দন খুঁজে পেয়েছিল। আমার প্রাথমিক সাহিত্যকর্মে প্রতিফলিত হতো অনুরাগের কোমলতা, গভীর ভালোবাসার উচ্ছ্বাস এবং আবেগময় অন্তরঙ্গতার এক স্বর্গীয় সৌন্দর্য। কিন্তু পাঁচ বছর পর, এক অপ্রত্যাশিত বিশ্বাসভঙ্গ আমার অন্তর্লোককে গভীরভাবে আলোড়িত করে; চূর্ণবিচূর্ণ করে দেয় বিশ্বাসের ভিত এবং আমূল পরিবর্তন ঘটায় মানবসম্পর্ক ও জীবনবোধের প্রতি আমার দৃষ্টিভঙ্গির। সেই মর্মস্পর্শী অভিজ্ঞতা হয়ে ওঠে আমার সৃজনশীল চেতনার এক অভূতপূর্ব সন্ধিক্ষণ, যা আমাকে জীবনকে সম্পূর্ণ ভিন্ন এক সাহিত্যিক দৃষ্টিকোণ থেকে অবলোকন করতে শিখিয়েছে। প্রতারণার যন্ত্রণা, বিচ্ছেদের হাহাকার এবং নিঃসঙ্গতার দীর্ঘশ্বাস ক্রমশ রূপান্তরিত হয়েছে আত্মজিজ্ঞাসা, অন্তর্দর্শন ও সৃজনশীল অনুপ্রেরণার এক অফুরন্ত উৎসে। জীবনের অসংখ্য উত্থান-পতন, প্রাপ্তি-অপ্রাপ্তি ও বৈচিত্র্যময় অভিজ্ঞতার পথ অতিক্রম করতে করতে আমি আবিষ্কার করেছি আত্মোপলব্ধির এক অনাবিষ্কৃত দিগন্ত; যেখানে মানবমনের অব্যক্ত অনুভূতি ও দুর্বোধ্য আবেগসমূহ আমার কলমের নিবিড় স্পর্শে খুঁজে পেয়েছে গভীরতম অভিব্যক্তি।',
      'ভূগোল বিষয়ে স্নাতকোত্তর (M.Sc. in Geography),,সাহিত্যসাধনার পরিধি বিস্তৃত কবিতা, ছোটগল্প, উপন্যাস এবং অনুভূতিঋদ্ধ নানা আখ্যানজুড়ে। আমার কাছে লেখালেখি নিছক ভাষার প্রচলিত সীমারেখায় আবদ্ধ কোনো অভিব্যক্তি নয়; বরং এটি চেতনা, কল্পনা এবং মানবাত্মার অতলান্ত গভীরতার সঙ্গে এক অন্তরঙ্গ আত্মিক সংলাপ। আমি কেবল পৃষ্ঠার বুকে শব্দ লিপিবদ্ধ করি না; অনুভূতির অনুপম ভাষায় নিজের অন্তর্লোকের অব্যক্ত জটিলতাগুলোকেও অমরত্ব দেওয়ার প্রয়াস চালাই। আমার বিশ্বাস, কিছু অনুভূতি শব্দের প্রচলিত সীমানায় কখনোই সম্পূর্ণ ধরা দেয় না; তবুও কলমের সূক্ষ্ম স্পর্শে তারা লাভ করে এক চিরন্তন অস্তিত্ব। আমার প্রিয় পাঠকদের প্রতি আহ্বান—শব্দের আক্ষরিক অর্থের গণ্ডি পেরিয়ে অনুভবের গভীরে প্রবেশ করুন, নীরবতার অন্তরালে লুকিয়ে থাকা অনুচ্চারিত কথাগুলো অনুধাবন করুন এবং প্রতিটি আখ্যানের অন্তর্নিহিত জীবনবোধের রহস্য উন্মোচন করুন।',
    ],
    closing: 'আপনাদের প্রত্যেকের প্রতি রইল আমার হৃদয়ের গভীরতম প্রদেশ থেকে উৎসারিত উষ্ণতা, অকৃত্রিম ভালোবাসা ও আন্তরিক কৃতজ্ঞতার এক অনিঃশেষ বহিঃপ্রকাশ।',
    signOff: 'শব্দ ও অনুভূতির নিবিড়তায়,',
    signName: 'আনন্দ মান্না',
    signRole: 'প্রতিষ্ঠাতা ও লেখক — Ananda Lipies',
    tagline: 'যেখানে শব্দেরা অনুভূতি হয়ে ওঠে।',
  },
}

const LANGUAGES = [
  { key: 'en', label: 'English' },
  { key: 'bn', label: 'বাংলা' },
]

/* ---- Small ornament: a quill nib between two hairlines ---- */
function EyebrowRule() {
  return (
    <div className="about-page__eyebrow" aria-hidden="true">
      <span className="about-page__eyebrow-line" />
      <span className="about-page__eyebrow-text section-label">About the Author · লেখক পরিচিতি</span>
      <span className="about-page__eyebrow-line" />
    </div>
  )
}

/* =========================================================
   PAGE
   ========================================================= */
export default function AboutPage() {
  useSeo({
    title: 'About Ananda Manna (লেখক পরিচিতি) | Bengali Author & Poet',
    description:
      'Meet Ananda Manna — Bengali author, poet and founder of Ananda Lipies. M.Sc. in Geography, writer of Bengali poetry, short stories, novels and articles.',
    keywords:
      'Ananda Manna, আনন্দ মান্না, Bengali author, Bengali poet, লেখক পরিচিতি, Bangla writer, Ananda Lipies founder, Bengali literature author',
    path: '/about',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'AboutPage',
      name: 'About Ananda Manna',
      url: `${SITE_URL}/about`,
      inLanguage: ['bn', 'en'],
      mainEntity: {
        '@type': 'Person',
        name: 'Ananda Manna',
        alternateName: 'আনন্দ মান্না',
        jobTitle: 'Author & Poet',
        description:
          'Bengali author, poet and founder of Ananda Lipies. Holds an M.Sc. in Geography and writes Bengali poetry, short stories, novels and articles.',
        knowsLanguage: ['Bengali', 'English'],
        url: `${SITE_URL}/about`,
      },
    },
  })

  const prefersReduced = useReducedMotion()
  const [lang, setLang] = useState('en')
  const letter = LETTER[lang]

  /* Elements rise into place, staggered down the masthead. */
  const riseIn = (delay = 0) => ({
    hidden: { opacity: 0, y: prefersReduced ? 0 : 22 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.62, ease: [0.25, 0.1, 0.25, 1], delay },
    },
  })

  return (
    <>
      <Header />

      <main id="main-content" className="about-page">

        {/* ==================================================
            HERO — the artwork alone, no copy laid over it
            ================================================== */}
        <section className="about-page__hero" id="about" aria-label="About the author">
          <img
            src={aboutHeroImg}
            alt="Ananda Manna — about the author"
            className="about-page__hero-img"
            width="1367"
            height="736"
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
          <div className="about-page__hero-fade" aria-hidden="true" />
        </section>

        {/* ==================================================
            MASTHEAD + LETTER
            ================================================== */}
        <section className="about-page__body">
          <div className="container">

            <motion.div
              className="about-page__identity"
              initial="hidden"
              animate="visible"
            >
              <motion.div variants={riseIn(0)}>
                <EyebrowRule />
              </motion.div>

              <motion.div className="about-page__avatar" variants={riseIn(0.08)}>
                <img src={authorImg} alt="Ananda Manna — author portrait" />
              </motion.div>

              <motion.h1 className="about-page__name" variants={riseIn(0.16)}>
                ANANDA MANNA
              </motion.h1>

              <motion.p className="about-page__name-bn" lang="bn" variants={riseIn(0.22)}>
                আনন্দ মান্না
              </motion.p>

              <motion.p className="about-page__role" variants={riseIn(0.28)}>
                Founder &amp; Author – Ananda Lipies
              </motion.p>

              <motion.p className="about-page__role-bn" lang="bn" variants={riseIn(0.32)}>
                প্রতিষ্ঠাতা ও লেখক — Ananda Lipies
              </motion.p>

              <motion.div
                className="about-page__rule"
                aria-hidden="true"
                variants={riseIn(0.36)}
              />
            </motion.div>

            {/* ---- Language switch ---- */}
            <div className="about-page__toggle-row">
              <div className="about-page__toggle" role="group" aria-label="Reading language">
                {LANGUAGES.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    className={`about-page__toggle-btn${lang === item.key ? ' is-active' : ''}`}
                    aria-pressed={lang === item.key}
                    onClick={() => setLang(item.key)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ---- The letter (cross-fades on language change) ---- */}
            <div className="about-page__reading">
              <AnimatePresence mode="wait">
                <motion.div
                  key={lang}
                  initial={{ opacity: 0, y: prefersReduced ? 0 : 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: prefersReduced ? 0 : -10 }}
                  transition={{ duration: 0.32, ease: 'easeOut' }}
                >
                  <div className="about-page__prose" lang={letter.dir}>
                    {letter.paragraphs.map((paragraph, index) => (
                      <p
                        key={index}
                        className={`about-page__para about-page__para--${letter.dir}`}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>

                  <blockquote className="about-page__closing" lang={letter.dir}>
                    <span className="about-page__closing-mark" aria-hidden="true">&ldquo;</span>
                    <p className={`about-page__closing-text about-page__closing-text--${letter.dir}`}>
                      {letter.closing}
                    </p>
                  </blockquote>

                  <div className="about-page__signature" lang={letter.dir}>
                    <p className="about-page__signoff">{letter.signOff}</p>
                    <p className="about-page__sign-name">{letter.signName}</p>
                    <p className="about-page__sign-role">{letter.signRole}</p>
                  </div>

                  <div className="about-page__tagline">
                    <span className="about-page__tagline-line" aria-hidden="true" />
                    <span
                      className={`about-page__tagline-text about-page__tagline-text--${letter.dir}`}
                      lang={letter.dir}
                    >
                      {letter.tagline}
                    </span>
                    <span className="about-page__tagline-line" aria-hidden="true" />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

          </div>
        </section>
      </main>

      <Footer />
    </>
  )
}
