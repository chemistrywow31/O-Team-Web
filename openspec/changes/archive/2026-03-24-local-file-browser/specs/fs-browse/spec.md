## ADDED Requirements

### Requirement: Directory listing endpoint
The system SHALL expose `GET /api/v1/fs/browse` that returns the list of subdirectories for a given path.

#### Scenario: List subdirectories of a valid path
- **WHEN** client sends `GET /api/v1/fs/browse?path=/Users/wow/wrk`
- **THEN** response status is 200 with JSON body `{ entries: [...] }` where each entry contains `name` (string), `path` (string, absolute), and `hasChildren` (boolean)

#### Scenario: Default to home directory when no path provided
- **WHEN** client sends `GET /api/v1/fs/browse` without a `path` query parameter
- **THEN** response uses the server's home directory (`os.homedir()`) as the listing root

#### Scenario: Path does not exist
- **WHEN** client sends `GET /api/v1/fs/browse?path=/nonexistent/path`
- **THEN** response status is 400 with error code `INVALID_PATH` and a descriptive message

#### Scenario: Path is a file, not a directory
- **WHEN** client sends `GET /api/v1/fs/browse?path=/Users/wow/.zshrc`
- **THEN** response status is 400 with error code `NOT_A_DIRECTORY`

### Requirement: Directory-only listing
The system SHALL return only directories in the listing, never regular files.

#### Scenario: Directory contains files and subdirectories
- **WHEN** client lists a directory that contains both files and subdirectories
- **THEN** response entries include only subdirectories, files are excluded

### Requirement: Entries sorted alphabetically
The system SHALL return entries sorted by name in case-insensitive alphabetical order, with hidden directories (dot-prefixed) listed after visible ones.

#### Scenario: Mixed visible and hidden directories
- **WHEN** client lists a directory containing `.git`, `src`, `node_modules`, `.vscode`
- **THEN** entries are ordered: `node_modules`, `src`, `.git`, `.vscode`

### Requirement: Path traversal protection
The system SHALL reject paths containing `..` segments to prevent directory traversal attacks.

#### Scenario: Path with traversal attempt
- **WHEN** client sends `GET /api/v1/fs/browse?path=/Users/wow/../../etc`
- **THEN** response status is 400 with error code `INVALID_PATH`

### Requirement: hasChildren hint
Each directory entry SHALL include a `hasChildren` boolean indicating whether the directory contains subdirectories, to enable lazy-loading UI expand indicators.

#### Scenario: Directory with subdirectories
- **WHEN** an entry represents a directory that contains at least one subdirectory
- **THEN** `hasChildren` is `true`

#### Scenario: Empty directory
- **WHEN** an entry represents an empty directory
- **THEN** `hasChildren` is `false`

### Requirement: Permission-denied handling
The system SHALL gracefully handle directories the process cannot read.

#### Scenario: Listing a directory without read permission
- **WHEN** client lists a directory the server process cannot read
- **THEN** response status is 403 with error code `PERMISSION_DENIED`

#### Scenario: Subdirectory without read permission in listing
- **WHEN** a parent directory contains a subdirectory the process cannot read
- **THEN** that subdirectory is still included in entries but `hasChildren` is `false`
