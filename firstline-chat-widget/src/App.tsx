import ChatWidget from './ChatWidget';

function App() {
  return (
    <div style={{ padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>Chat Widget Preview</h1>
      <p>This is a preview of the FirstLine chat widget. Click the bubble in the bottom right to open it.</p>
      <ChatWidget apiBaseUrl="http://localhost:8000" socketUrl="http://localhost:8000" />
    </div>
  );
}

export default App;