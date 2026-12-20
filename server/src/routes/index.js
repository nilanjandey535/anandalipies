import { Router } from 'express'

import adminRoutes from './admin.routes.js'
import mediaRoutes from './media.routes.js'
import otpRoutes from './otp.routes.js'
import publicationRoutes from './publication.routes.js'
import reviewRoutes from './review.routes.js'

const router = Router()

router.use('/publications', publicationRoutes)
router.use('/reviews', reviewRoutes)
router.use('/media', mediaRoutes)
router.use('/otp', otpRoutes)
router.use('/admin', adminRoutes)

export default router
