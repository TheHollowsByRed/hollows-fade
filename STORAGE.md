# MadeByRed development storage policy

Applies to Fade and future MadeByRed projects.

- Store each project under `MadeByRed/Apps/<Project>` in the existing Nextcloud Vault on Nexus. The server's external Vault drive hosts the Nextcloud master tree. On Salem, use the existing Nextcloud sync connection, which keeps selected files on Salem's internal drive.
- Keep Nextcloud, MadeByRed's existing hierarchy and existing projects intact. The earlier NFS and migration proposals are canceled.
- Prefer small source trees. Keep private assets and internal notes in appropriately permissioned Nextcloud folders and exclude them from Git and any Pages artifact. Keep original private test assets in their existing locations and use disposable copies for tests.
- Use Git for version control. Create, push to or publish a GitHub repository or Pages site only with approval. Review the complete Git and Pages file sets for private assets, notes, paths and credentials before publishing.
- For Fade and all future MadeByRed repositories, configure the Git author locally as `MadeByRed <252491736+MadeByRed@users.noreply.github.com>`. Use repository-level Git configuration so unrelated projects keep their own identities.
- Exclude dependencies, caches, build outputs and generated archives from Git. A Git ignore rule does not configure Nextcloud. Avoid creating bulky reproducible files in the synced tree wherever practical. Use per-project selective sync only after confirming all important local changes and private assets exist safely elsewhere. Preserve existing local files and global sync settings unless explicitly authorized.
- Work from a single active Git working tree at a time. Use Git for source history and review Nextcloud sync status independently. Verify independent backups for private assets and unpushed work before removing any local copy.

## Fade

Project path in Nextcloud is `MadeByRed/Apps/Fade`. Salem's working path is that same relative path within its existing Nextcloud Vault. The backing Salem and Nexus filesystems were independently verified as ext4. Fade uses static assets with zero runtime packages and no persistent project build cache. Browser test artifacts and private test copies are disposable. The Pages payload is an explicit allowlist of browser assets.

The initial project files were confirmed present server-side through read-only inspection on Nexus. Nextcloud also synced the small local Git metadata directory under the current configuration. Coordinate access from other machines and avoid concurrent Git operations on its synced copies.
