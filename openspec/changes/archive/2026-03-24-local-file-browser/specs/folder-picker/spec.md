## ADDED Requirements

### Requirement: Folder browser component in Local Path tab
The TeamUploadDialog Local Path tab SHALL display an interactive folder browser below the path text input, allowing users to visually navigate and select directories.

#### Scenario: Open Local Path tab
- **WHEN** user switches to the "Local Path" tab in TeamUploadDialog
- **THEN** a folder browser is displayed showing the contents of the user's home directory

#### Scenario: Expand a folder
- **WHEN** user clicks the expand arrow on a folder that has `hasChildren: true`
- **THEN** the folder's subdirectories are fetched and displayed as indented children

#### Scenario: Collapse a folder
- **WHEN** user clicks the expand arrow on an already-expanded folder
- **THEN** the folder's children are hidden

#### Scenario: Select a folder
- **WHEN** user clicks on a folder name (not the expand arrow)
- **THEN** the folder's absolute path is populated into the Local Path text input field

### Requirement: Breadcrumb navigation
The folder browser SHALL display a breadcrumb bar showing the current navigation path, allowing users to jump to any ancestor directory.

#### Scenario: Click breadcrumb segment
- **WHEN** user clicks on a breadcrumb segment (e.g., "wrk" in `/Users/wow/wrk/projects`)
- **THEN** the folder browser navigates to that directory and refreshes the listing

### Requirement: Path text input preserved
The existing Local Path text input SHALL remain functional for direct path entry.

#### Scenario: Type a path manually
- **WHEN** user types an absolute path into the text input and presses Enter or clicks outside
- **THEN** the folder browser navigates to that directory if it exists

#### Scenario: Type an invalid path
- **WHEN** user types a non-existent path into the text input
- **THEN** the folder browser shows an inline error message and retains the previous listing

### Requirement: Loading state
The folder browser SHALL show a loading indicator while fetching directory contents.

#### Scenario: Slow directory listing
- **WHEN** the API response takes more than 200ms
- **THEN** a loading spinner is shown in the expanded folder area

### Requirement: Empty directory display
The folder browser SHALL indicate when a directory contains no subdirectories.

#### Scenario: Expand empty directory
- **WHEN** user expands a directory that contains no subdirectories
- **THEN** a "No subdirectories" message is displayed
