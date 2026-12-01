# Fade status

The project uses the existing Nextcloud sync path under MadeByRed/Apps. The initial files were confirmed on Nexus and local Git is initialized. GitHub repository creation, push and deployment are pending approval. No NFS or migration is planned.

The initial app implements deterministic image processing, logo modes, manual correction, previews, sequential batches, PNG and ZIP exports, and an offline app shell. Automated fixtures and the programmatic Phantom checks passed. The static Pages payload passed headless Chrome and Firefox checks for offline processing, previews and keyboard correction. See TESTING.md for the limits of these checks.

Remaining before release include real-device tests on Hex and Sable 2.0, Android installation, physical touch and memory checks, official branding if and when provided, and owner approval of the MIT license proposal. No large real-image batch has been run.
