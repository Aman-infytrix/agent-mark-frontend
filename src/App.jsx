import { useState, useRef, useEffect } from 'react'
import './App.css'
import ChartView from './components/ChartView'
import * as XLSX from 'xlsx'

const API_BASE = 'http://localhost:3001/api'

function App() {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId] = useState(() => `session_${Date.now()}`)
  const [brands, setBrands] = useState([])
  const [selectedBrand, setSelectedBrand] = useState('')
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  useEffect(() => {
    fetchBrands()
  }, [])

  const fetchBrands = async () => {
    try {
      const response = await fetch(`${API_BASE}/brands`)
      const data = await response.json()
      if (data.success) {
        setBrands(data.brands)
      }
    } catch (error) {
      console.error('Failed to fetch brands:', error)
    }
  }

  const handleSend = async () => {
    const trimmedInput = input.trim()
    if (!trimmedInput || loading) return

    // Add user message
    const userMessage = {
      id: Date.now(),
      type: 'user',
      content: trimmedInput
    }
    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const response = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: trimmedInput,
          sessionId,
          brand: selectedBrand
        })
      })

      const data = await response.json()

      // Add bot response
      const botMessage = {
        id: Date.now() + 1,
        type: 'bot',
        response: data
      }
      setMessages(prev => [...prev, botMessage])
    } catch (error) {
      const errorMessage = {
        id: Date.now() + 1,
        type: 'bot',
        response: {
          success: false,
          type: 'error',
          error: 'Failed to connect to the server. Please make sure the backend is running.'
        }
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const handleSuggestion = (text) => {
    setInput(text)
    inputRef.current?.focus()
  }

  const handleClearHistory = async () => {
    try {
      await fetch(`${API_BASE}/clear-history`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ sessionId })
      })
      setMessages([])
    } catch (error) {
      console.error('Failed to clear history:', error)
    }
  }

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-title">
          <h1>Agent Mark</h1>
        </div>
        <div className="header-actions">
          <select
            className="brand-select"
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
          >
            <option value="">All Brands</option>
            {brands.map((brand, index) => (
              <option key={index} value={brand}>{brand}</option>
            ))}
          </select>
          <button className="header-btn" onClick={handleClearHistory}>
            Clear Chat
          </button>
        </div>
      </header>

      {/* Chat Container */}
      <main className="chat-container">
        <div className="messages">
          {messages.length === 0 && (
            <div className="welcome">
              <h2>Welcome to Agent Mark</h2>
              <p>Ask me anything about your Business. I'll help you with your questions.</p>
              <div className="suggestions">
                <button className="suggestion-btn" onClick={() => handleSuggestion('Show me all available tables')}>
                  Show all tables
                </button>
                <button className="suggestion-btn" onClick={() => handleSuggestion('What columns are in the first table?')}>
                  Explore table structure
                </button>
                <button className="suggestion-btn" onClick={() => handleSuggestion('Show me the first 10 rows from any table')}>
                  Sample data
                </button>
              </div>
            </div>
          )}

          {messages.map((message) => (
            <div key={message.id} className={`message ${message.type}`}>
              <div className="message-avatar">
                {message.type === 'user' ? 'User' : 'Bot'}
              </div>
              <div className="message-content">
                {message.type === 'user' ? (
                  <div className="message-bubble">
                    {message.content}
                  </div>
                ) : (
                  <BotResponse response={message.response} onCopy={copyToClipboard} />
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="message bot">
              <div className="message-avatar">Bot</div>
              <div className="message-content">
                <div className="loading">
                  <div className="loading-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                  Thinking...
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* Input Area */}
      <div className="input-area">
        <div className="input-container">
          <textarea
            ref={inputRef}
            className="input-field"
            placeholder="Ask a question about your database..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={loading}
          />
          <button
            className="send-btn"
            onClick={handleSend}
            disabled={!input.trim() || loading}
          >
            <svg className="send-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  )
}

// Bot Response Component
function BotResponse({ response, onCopy }) {
  if (!response.success && response.type === 'error') {
    return (
      <div className="error-message">
        <div className="error-label">Error</div>
        {response.error || response.message}
      </div>
    )
  }

  if (response.type === 'text') {
    return (
      <div className="message-bubble">
        {response.message}
      </div>
    )
  }

  if (response.type === 'query_result') {
    return (
      <>
        {/* Explanation */}
        {response.queryExplanation && (
          <div className="message-bubble">
            <p className="explanation">{response.queryExplanation}</p>
          </div>
        )}

        {/* SQL Query */}
        <div className="sql-container">
          <div className="sql-header">
            <span className="sql-label">SQL Query</span>
            <button className="copy-btn" onClick={() => onCopy(response.sql)}>
              Copy
            </button>
          </div>
          <pre className="sql-code">{response.sql}</pre>
        </div>

        {/* Results Table/Chart */}
        {response.columns && response.rows && (
          <ResultsView
            columns={response.columns}
            rows={response.rows}
            rowCount={response.rowCount}
          />
        )}

        {/* Result Explanation */}
        {response.resultExplanation && (
          <div className="message-bubble">
            <p className="explanation">Note: {response.resultExplanation}</p>
          </div>
        )}
      </>
    )
  }

  if (response.type === 'query_error') {
    return (
      <>
        <div className="sql-container">
          <div className="sql-header">
            <span className="sql-label">SQL Query</span>
            <button className="copy-btn" onClick={() => onCopy(response.sql)}>
              Copy
            </button>
          </div>
          <pre className="sql-code">{response.sql}</pre>
        </div>
        <div className="error-message">
          <div className="error-label">Query Error</div>
          {response.error}
        </div>
      </>
    )
  }

  return (
    <div className="message-bubble">
      {JSON.stringify(response)}
    </div>
  )
}

// Results View with Table/Chart Toggle and Pagination
function ResultsView({ columns, rows, rowCount }) {
  const [viewMode, setViewMode] = useState('table')
  const [currentPage, setCurrentPage] = useState(1)
  const pageSize = 50

  const totalPages = Math.ceil(rows.length / pageSize)
  const startIndex = (currentPage - 1) * pageSize
  const endIndex = Math.min(startIndex + pageSize, rows.length)
  const currentRows = rows.slice(startIndex, endIndex)

  const handlePrevPage = () => {
    setCurrentPage(prev => Math.max(prev - 1, 1))
  }

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(prev + 1, totalPages))
  }

  const handleFirstPage = () => {
    setCurrentPage(1)
  }

  const handleLastPage = () => {
    setCurrentPage(totalPages)
  }

  const handleDownloadExcel = () => {
    // Create worksheet data with headers
    const wsData = [columns, ...rows]
    const ws = XLSX.utils.aoa_to_sheet(wsData)

    // Create workbook and add worksheet
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Query Results')

    // Generate filename with timestamp
    const timestamp = new Date().toISOString().slice(0, 19).replace(/[:-]/g, '')
    const filename = `query_results_${timestamp}.xlsx`

    // Download the file
    XLSX.writeFile(wb, filename)
  }

  if (rows.length === 0) {
    return (
      <div className="results-container">
        <div className="results-header">
          <span className="results-label">Results</span>
          <span className="results-count">0 rows</span>
        </div>
        <div style={{ padding: '1rem', color: 'var(--text-muted)' }}>
          No results found
        </div>
      </div>
    )
  }

  return (
    <div className="results-container">
      <div className="results-header">
        <span className="results-label">Results</span>
        <div className="results-actions">
          <div className="view-toggle">
            <button
              className={`toggle-btn ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              Table
            </button>
            <button
              className={`toggle-btn ${viewMode === 'chart' ? 'active' : ''}`}
              onClick={() => setViewMode('chart')}
            >
              Chart
            </button>
          </div>
          <button
            className="download-btn"
            onClick={handleDownloadExcel}
            title="Download as Excel"
          >
            Download Excel
          </button>
          <span className="results-count">{rowCount} rows</span>
        </div>
      </div>

      {viewMode === 'table' ? (
        <div className="results-table-wrapper">
          <table className="results-table">
            <thead>
              <tr>
                {columns.map((col, i) => (
                  <th key={i}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {currentRows.map((row, i) => (
                <tr key={startIndex + i}>
                  {row.map((cell, j) => (
                    <td key={j} title={String(cell ?? '')}>
                      {cell === null ? <em style={{ opacity: 0.5 }}>NULL</em> : String(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="pagination-controls">
              <div className="pagination-info">
                Showing {startIndex + 1} - {endIndex} of {rows.length} rows
              </div>
              <div className="pagination-buttons">
                <button
                  className="pagination-btn"
                  onClick={handleFirstPage}
                  disabled={currentPage === 1}
                  title="First Page"
                >
                  ««
                </button>
                <button
                  className="pagination-btn"
                  onClick={handlePrevPage}
                  disabled={currentPage === 1}
                  title="Previous Page"
                >
                  «
                </button>
                <span className="pagination-page-info">
                  Page {currentPage} of {totalPages}
                </span>
                <button
                  className="pagination-btn"
                  onClick={handleNextPage}
                  disabled={currentPage === totalPages}
                  title="Next Page"
                >
                  »
                </button>
                <button
                  className="pagination-btn"
                  onClick={handleLastPage}
                  disabled={currentPage === totalPages}
                  title="Last Page"
                >
                  »»
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <ChartView columns={columns} rows={rows} />
      )}
    </div>
  )
}

export default App
