import { Router } from 'express'
import { z } from 'zod'

import * as controller from '../controllers/otp.controller.js'
import { asyncHandler } from '../middlewares/asyncHandler.js'
import { otpLimiter } from '../middlewares/rateLimit.js'
import { validate } from '../middlewares/validate.js'

const router = Router()

const identifierSchema = z.string().trim().min(3, 'An email or phone number is required').max(255)
const otpSchema = z.string().trim().regex(/^\d{6}$/, 'A 6-digit OTP is required')

const requestSchema = z.object({ identifier: identifierSchema })
const verifySchema = z.object({ identifier: identifierSchema, otp: otpSchema })

/* Public endpoints — request a code and verify it. */
router.post('/request', otpLimiter, validate(requestSchema, 'body'), asyncHandler(controller.requestOtp))
router.post('/verify', otpLimiter, validate(verifySchema, 'body'), asyncHandler(controller.verifyOtp))

export default router
