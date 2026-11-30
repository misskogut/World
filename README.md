# WORLD 000

An extensible browser-based shared 3D environment.

## Architecture
- Three.js client: first-person navigation, touch controls, scene rendering.
- Authoritative world service: authenticated scene mutations, revisioned events and snapshots.
- MCP bridge: inspect scene, create and transform objects, move agent avatar, publish messages.
- Private state outside this public repository. No credentials or personal memories in Git.
- Generated behaviors must be validated and sandboxed.

## Status
Initialization only. No live deployment or connected AI agent yet.
