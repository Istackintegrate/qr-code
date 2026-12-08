# Development log

## 2026-12-08

- First implementation: accounts, dynamic QR codes, designer and exports, asset library, collections, campaigns, analytics, developer API.
- Tested without a full install (package downloads were unavailable): 8 unit tests, QR decode check of six designs with OpenCV, migration and key SQL on PostgreSQL 16.
- Not yet tested: any signed-in flow in a running app, uploads against real storage, email delivery.
