import { z } from 'zod'

// Evita que o Zod tente compilar validadores com Function sob a CSP da página.
z.config({ jitless: true })

export { z }
