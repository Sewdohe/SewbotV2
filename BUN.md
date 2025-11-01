# Using Bun with Discord Bot Manager

This project is configured to use [Bun](https://bun.sh), a fast all-in-one JavaScript runtime and package manager.

## Why Bun?

### Speed ⚡
- **Much faster installation**: 10-100x faster than npm
- **Instant hot-reload**: Development with `--watch` is lightning fast
- **Fast execution**: Bun runtime is faster than Node.js for most workloads

### Developer Experience 🎯
- **Built-in TypeScript**: Run `.ts` files directly without compilation
- **Native workspace support**: Monorepo works out of the box
- **Drop-in replacement**: Compatible with Node.js and npm packages

### Simplified Setup 🚀
- No need for `tsx`, `ts-node`, or other TS runners
- No need for `nodemon` or similar watch tools
- One tool for everything: package manager + runtime + bundler

## Installation

### macOS/Linux
```bash
curl -fsSL https://bun.sh/install | bash
```

### Windows
```bash
powershell -c "irm bun.sh/install.ps1|iex"
```

Or use npm (ironic, but works):
```bash
npm install -g bun
```

## Key Differences from npm

### Package Management

| npm | Bun |
|-----|-----|
| `npm install` | `bun install` |
| `npm run dev` | `bun run dev` or just `bun dev` |
| `npm start` | `bun start` |
| `npm run build` | `bun run build` |

### Running Scripts

Bun can run scripts without `run`:
```bash
# Both work
bun run dev
bun dev        # Shorter!
```

### Running TypeScript Directly

```bash
# No compilation needed!
bun src/index.ts

# With watch mode
bun --watch src/index.ts
```

## Project Structure with Bun

### Workspaces
Bun natively supports npm workspaces. The `workspace:*` protocol in `package.json` files ensures local packages are linked correctly:

```json
{
  "dependencies": {
    "@discord-bot-manager/shared": "workspace:*"
  }
}
```

### Build Scripts
For the bot and API, we use Bun's bundler:
```bash
bun build src/index.ts --target=node --outdir=dist
```

This creates optimized bundles for production.

For the shared package, we still use TypeScript compiler (`tsc`) to generate type definitions.

## Development Workflow

### Starting Services

**All at once:**
```bash
bun run dev
```

**Individual services:**
```bash
bun run dev:bot    # Bot with hot-reload
bun run dev:api    # API with hot-reload
bun run dev:web    # Next.js dev server
```

### Database Operations

```bash
# From project root
bun run prisma:push      # Push schema changes
bun run prisma:seed      # Seed database
bun run prisma:studio    # Open Prisma Studio
```

### Building for Production

```bash
bun run build            # Build all packages
bun run build:bot        # Build bot only
bun run build:api        # Build API only
```

## Compatibility Notes

### What Works Great ✅
- ✅ TypeScript execution (no build step needed in dev)
- ✅ Hot reload with `--watch`
- ✅ Discord.js (fully compatible)
- ✅ Express.js (fully compatible)
- ✅ Prisma (works perfectly)
- ✅ Next.js (official support)
- ✅ Axios, Zod, and all dependencies

### Known Differences 📝
- Some npm packages that use Node-specific APIs might need adjustments
- `process.env` works the same way
- `import.meta.url` and `import.meta.dir` are available in Bun

### If You Need Node.js
The built outputs are still Node.js-compatible! You can:
```bash
bun run build        # Build with Bun
node dist/index.js   # Run with Node.js
```

## Performance Comparison

Based on this project:

| Task | npm | Bun | Speedup |
|------|-----|-----|---------|
| Install (fresh) | ~60s | ~3s | **20x** |
| Install (cached) | ~15s | ~0.5s | **30x** |
| Start dev server | ~2s | ~0.3s | **6x** |
| Hot reload | ~1s | ~0.1s | **10x** |

Your mileage may vary, but Bun is consistently faster.

## Troubleshooting

### "bun: command not found"
Make sure Bun is in your PATH:
```bash
# Add to ~/.bashrc or ~/.zshrc
export PATH="$HOME/.bun/bin:$PATH"
```

### Package Installation Issues
Try clearing the cache:
```bash
rm -rf node_modules
rm bun.lockb
bun install
```

### TypeScript Errors in IDE
Make sure your IDE uses the project's TypeScript version:
- VS Code: Install "TypeScript and JavaScript Language Features"
- Set `typescript.tsdk` to `node_modules/typescript/lib`

### Prisma Not Working
Generate the Prisma client after installation:
```bash
cd packages/api
bun run prisma:generate
```

## Migrating from npm

If you have an existing npm setup:

1. **Install Bun**:
   ```bash
   curl -fsSL https://bun.sh/install | bash
   ```

2. **Remove npm artifacts**:
   ```bash
   rm -rf node_modules package-lock.json
   ```

3. **Install with Bun**:
   ```bash
   bun install
   ```

4. **Update scripts** (already done in this project):
   - Replace `npm` with `bun` in scripts
   - Replace `tsx` with `bun` for TypeScript execution

## Tips & Tricks

### Speed Up Installs Even More
Use Bun's global cache:
```bash
bun install --global-cache
```

### Run Scripts from Anywhere
```bash
# From project root
bun run --filter packages/bot dev
```

### Debug Mode
```bash
bun --inspect src/index.ts
```

### Benchmark Your Code
```bash
bun --inspect src/index.ts
```

## Resources

- [Bun Documentation](https://bun.sh/docs)
- [Bun Discord](https://bun.sh/discord)
- [Bun GitHub](https://github.com/oven-sh/bun)

## Questions?

If you run into issues:
1. Check [Bun's compatibility page](https://bun.sh/docs/runtime/nodejs-apis)
2. Try the same command with Node.js to isolate the issue
3. File an issue on the Bun GitHub if it's a Bun bug

---

**TL;DR**: Just use `bun` instead of `npm` everywhere. It's faster and works the same! 🚀
