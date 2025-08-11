# Blink Auth App

A secure Electron application with Material UI styling that implements authentication for the Blink API.

## Features

- Secure authentication flow with the Blink API
- Username/password login
- OTP verification
- Token-based session management
- Dark theme Material UI interface
- Device listing and status display
- Portable configuration in JSON format

## Prerequisites

- Node.js (v14 or later)
- npm (v6 or later)

## Installation

1. Clone the repository or extract the project files
2. Install dependencies:

```bash
npm install
```

## Development

To run the application in development mode:

```bash
npm run dev
```

This will start the React development server and launch the Electron application.

## Building

To build the application for production:

```bash
npm run build
```

This will create a portable executable in the `dist` directory.

For a portable Windows executable specifically:

```bash
npm run build:portable
```

## Configuration

The application stores its configuration in a `config.json` file located in the same directory as the executable. This file contains:

- User credentials (email and password)
- Client information (unique ID and name)
- Authentication tokens
- Region-specific settings
- Application preferences

## Usage

1. Launch the application
2. Enter your Blink account credentials
3. If required, enter the verification PIN sent to your email
4. View your Blink devices and their status

## Security Note

This application stores credentials in plain text as requested. For production use, consider implementing encryption or using the system's secure credential storage.

## License

MIT