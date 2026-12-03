/**
 * MSW server shared by every test file. Tests add per-case handlers with
 * `server.use(...)`; unhandled requests fail the test.
 */
import { setupServer } from 'msw/node'

export const server = setupServer()
