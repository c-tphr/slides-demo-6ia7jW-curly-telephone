import type { DocumentData } from './model'
import { whitepaper } from './samples/whitepaper'
import { computeNotice } from './samples/compute-notice'
import { cloudAgreement } from './samples/cloud-agreement'

export const documents: DocumentData[] = [whitepaper, computeNotice, cloudAgreement]
