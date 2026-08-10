// Same shape @hono/zod-openapi@1.5.2 uses to re-export zod's `z`:
// https://github.com/honojs/middleware/pull/2069
import * as zodModule from 'zod'

export import z = zodModule.z
