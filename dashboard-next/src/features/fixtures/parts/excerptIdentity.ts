/**
 * The excerpt identity helpers moved to the instrument barrel in 06-12 (the explore Bench builds the same
 * CompareRow identities). This re-export keeps the fixtures sections and their tests on their old import
 * path; behaviour and the fixtures baselines are unchanged.
 */
export { excerptIdentity, excerptStatus } from '@/features/instrument';
