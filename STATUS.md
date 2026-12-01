# Fade status

The project uses the existing Nextcloud sync path under MadeByRed/Apps. The initial files were confirmed on Nexus and local Git is initialized. GitHub repository creation, push and deployment are pending approval. No NFS or migration is planned.

The initial app implements deterministic image processing, logo modes, manual correction, previews, sequential batches, PNG and ZIP exports, and an offline app shell. Automated fixtures and the programmatic Phantom checks passed. The static Pages payload passed headless Chrome and Firefox checks for offline processing, previews and keyboard correction. See TESTING.md for the limits of these checks.

Remaining before release include real-device tests on Hex and Sable 2.0, Android installation, physical touch and memory checks, official branding if and when provided, and owner approval of the MIT license proposal. No large real-image batch has been run.

The opaque Phantom variants passed a full-image audit against a border reference derived independently from each input. The local launcher serves the public allowlist on loopback and passed a private-path denial check. The repository has no remote. Fade uses the standard MadeByRed Git author from STORAGE.md. The first local commit retains its original Codex identity.

Owner acceptance on Salem and real-device checks on Hex and Sable 2.0 precede any release. The proposed license and GitHub publication remain pending owner approval.

## Phase 2

The owner verified automatic, circular and rounded-square removal, bulk processing and ZIP exports on Salem before this redesign. Phase 2 adds the new layout, thumbnail queue, install guidance and explicit PNG export controls. The removal engine remains the same.

An allowlisted, manually triggered Pages workflow targets `MadeByRed/hollows-fade` after approval. Design and licence approval, physical installation checks and live hosting verification remain open.

The refined release candidate uses the requested colour specifications and reserves a header slot for the official logo. The manual Pages workflow checks for `fade.thehollows.uk` before deployment. DNS and GitHub setup are pending approval.

Final typography and layout polishing is complete. The official icon, favicon and header image are pending receipt of the verified source asset. The supplied candidate inspected before integration did not have a fully opaque pure-black interior and was excluded from the repository and static package. The Pages custom-domain configuration is prepared. Publication, DNS and licence approval remain open.
