# GPT 4o Voice Chat Application

## Overview
A voice chat application that allows users to communicate with GPT-4o using voice input and receive audio responses in real-time via WebSocket and WebRTC connection.

## Core Features

### Settings Panel
- Input field for users to enter their GPT-4o API key
- API key is stored only in memory during the session (never persisted or logged)
- Clear indication that the API key is not stored
- Optional API key test utility that verifies the key with a GET request to `https://api.openai.com/v1/models`

### Language and Voice Selection
- Language selection dropdown or toggle allowing users to choose between English and French
- Voice selection dropdown allowing users to choose from available voice options
- Selected language determines the AI's response language
- Selected voice determines the AI's voice characteristics
- Language and voice selections persist for the current session and are stored as variables that can be changed at any time during the session
- When language or voice is changed during an active session, wait for the model to finish its current utterance before sending session updates
- Session updates occur when starting a new session and when changing language or voice during an active session
- Safeguard ensures that session instructions and voice always match the currently selected options

### Voice Recording and WebRTC Connection
- "Hold to talk" button interface
- Press and hold to start recording and establish WebSocket connection to `wss://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview`
- Include required headers: `Authorization: Bearer ${apiKey}` and `OpenAI-Beta: realtime=v1`
- Generate local WebRTC SDP offer when recording starts
- POST the SDP offer directly as raw body (not JSON or form field) to `https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview`
- Use headers: `Authorization: Bearer ${apiKey}`, `Content-Type: application/sdp`, and `OpenAI-Beta: realtime=v1`
- Send only the SDP string in the request body (no "session.sdp" or nested parameters)
- Set the returned SDP answer as the remote description
- Establish WebRTC peer connection using exchanged SDP data
- Stream audio to GPT-4o model via WebRTC connection
- Store the session ID from the established WebRTC connection for session management
- Release button to stop recording
- Visual feedback showing recording and connection state (active/inactive/connecting)

### Data Channel Initialization and Management
- Create the "oai-events" data channel immediately after the peer connection is initialized, before any session updates are sent
- Ensure the data channel is fully opened (via `onopen` event) before sending any messages
- Implement a queuing mechanism for pending updates (language or voice changes) until the data channel's `onopen` event fires
- Process queued updates in order once the data channel is ready
- All session management messages must wait for data channel readiness to prevent "datachannel not ready" errors

### Session Management via Data Channel
- Use the "oai-events" data channel on the RTCPeerConnection for all session updates
- Wait for the model to finish its current utterance (detected via `response.done` events) before sending any new `session.update` message to ensure proper synchronization and prevent mid-sentence interruptions
- Send `session.update` messages over the data channel when language or voice changes, dynamically updating both language and voice based on user selection
- Message format includes both `instructions` field (reflecting selected language) and `voice` field (reflecting selected voice)
- Instructions format: "You are a friendly conversational partner. Speak naturally, answer briefly, and respond quickly in [selected language]."
- After each `session.update`, immediately send a `response.create` message (e.g., "Continue this conversation, but speak in [selected language] starting now") to ensure smooth conversational transitions without losing context
- After the `response.create` message, send a `session.describe` message to confirm that the new instructions fully override the old ones
- Trigger session updates when session starts (to set initial language and voice) and when user changes language or voice during active session
- Handle data channel message failures with user-friendly error notifications (toast notifications)
- Provide feedback for successful language and voice updates
- Maintain proper synchronization so updates only occur after the current utterance ends and data channel is confirmed open, ensuring natural conversational flow

### Manual Update Control
- "Update" button visible in the UI that allows users to manually trigger the session update process
- Button sends the complete sequence: `session.update`, `response.create`, and `session.describe` messages based on currently selected language and voice
- Button only triggers updates after the data channel is confirmed open, preventing "datachannel not ready" errors
- Display loading or confirmation states when the update process is triggered
- Button is only active during active sessions and respects both utterance synchronization rules and data channel readiness

### Session Control
- "Stop Discussion" button that is always clickable and available during active sessions
- Button immediately terminates the current WebRTC connection and WebSocket session
- After stopping, the same button allows restarting a new discussion session
- Button re-establishes a fresh WebRTC connection and WebSocket session with OpenAI Realtime API
- When starting or restarting a session, always apply the currently selected language instructions and voice to the session via data channel after confirming channel readiness
- Clear visual state indication showing whether a session is active or stopped

### Real-time Audio Processing
- Stream audio directly through WebRTC peer connection to GPT-4o
- Handle streaming audio and text responses via established WebRTC connection
- Play received audio response immediately using browser audio APIs
- Support for real-time bidirectional audio streaming

### Error Handling
- Display browser compatibility warnings for unsupported WebRTC features
- Handle API errors gracefully with user-friendly messages
- Validate API key format before making requests
- Handle WebRTC connection failures and network connectivity issues
- Provide detailed error logging for both SDP exchange and WebSocket connection steps
- Surface OpenAI error messages to the user with clear feedback
- Provide clear error messages for each step of the signaling process:
  - SDP exchange errors with OpenAI API responses
  - ICE candidate gathering failures
  - WebSocket connection issues
- Handle data channel message failures for session updates with toast notifications
- Provide feedback for authentication errors and streaming issues
- Handle data channel readiness errors and provide clear feedback when channel is not ready

### Technical Requirements
- All processing happens in the frontend (no backend involvement)
- Use HTTPS for secure communication
- Support for modern browsers with WebRTC and MediaRecorder API
- Real-time WebRTC-based audio streaming capabilities
- WebSocket connection for signaling with OpenAI Realtime API
- Session management via "oai-events" data channel on RTCPeerConnection with proper initialization and readiness checks

## User Interface
- Clean, simple interface focused on the voice interaction
- Settings panel for API key configuration with optional test utility
- Language selection control easily accessible in the main interface
- Voice selection control easily accessible in the main interface
- Prominent hold-to-talk button
- Manual "Update" button for triggering session updates with user feedback states and data channel readiness validation
- Always-accessible stop discussion button for session control
- Status indicators for recording, WebRTC connection, data channel readiness, and playback states
- Error message display area with detailed debugging information
- Toast notifications for session update results via data channel
- Debug display for SDP offer and answer data
- App content language: English
