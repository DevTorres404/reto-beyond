# Mobile source layers

Screens in `app/` and view features in `features/` consume use cases, not HTTP or native stores directly. Use cases coordinate repositories; repositories own local-first reads and remote synchronization. `sync/` coordinates connectivity and refresh. `database/`, `services/http/`, and `services/security/` are infrastructure boundaries.
