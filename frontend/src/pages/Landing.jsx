import React from 'react'
import { useNavigate, Link } from 'react-router-dom'
import Navbar from '../components/Navbar'
import { useAuthStore, isSuperAdmin, isDeptAdmin, isWorker } from '../api/store'

export default function Landing() {
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()

  const dashboardLink = () => {
    if (isSuperAdmin(user)) return '/admin'
    if (isDeptAdmin(user)) return '/dept-admin'
    if (isWorker(user)) return '/worker'
    return '/submit'
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <Navbar />

      {/* Hero Section */}
      <div className="bg-gradient-to-b from-gray-900 to-gray-950 py-24">
        <div className="max-w-5xl mx-auto px-6 text-center space-y-8">
          <div className="space-y-3">
            <div className="text-6xl font-bold text-white">🏛️ City Watch</div>
            <div className="text-2xl font-semibold text-blue-400">Civic Infrastructure Evolved</div>
          </div>
          <p className="text-lg text-gray-300 max-w-2xl mx-auto">
            Report local infrastructure issues with AI-powered classification. Track issues in real-time and help your city thrive.
          </p>

          <div className="flex flex-wrap gap-4 justify-center pt-4">
            {isAuthenticated ? (
              <>
                <button onClick={() => navigate(dashboardLink())} className="btn-primary text-base px-8 py-3">
                  📊 Go to Dashboard
                </button>
                <button onClick={() => navigate('/heatmap')} className="btn-secondary text-base px-8 py-3">
                  🗺️ View Heatmap
                </button>
              </>
            ) : (
              <>
                <Link to="/register" className="btn-primary text-base px-8 py-3">
                  🚀 Get Started — Register
                </Link>
                <Link to="/login" className="btn-secondary text-base px-8 py-3">
                  🔑 Sign In
                </Link>
                <button onClick={() => navigate('/heatmap')} className="text-base px-6 py-3 rounded-xl text-gray-300 hover:text-white border border-white/10 hover:bg-white/5 transition-colors">
                  🗺️ View Heatmap
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="max-w-7xl mx-auto px-6 py-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">How It Works</h2>
          <p className="text-slate-400">Powerful AI-driven civic reporting platform</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: '📸',
              title: 'Report Issue',
              description: 'Upload photos or videos of infrastructure problems with location and description'
            },
            {
              icon: '🤖',
              title: 'AI Analyzes',
              description: 'Google Gemini AI classifies the issue, determines severity, and routes to right department'
            },
            {
              icon: '✅',
              title: 'Track Progress',
              description: 'Monitor your complaint status and see how it impacts your community'
            },
            {
              icon: '🗺️',
              title: 'Heatmap View',
              description: 'View all civic issues on an interactive map with real-time updates'
            },
            {
              icon: '🔗',
              title: 'Duplicate Detection',
              description: 'Automatically identifies and links duplicate reports for better tracking'
            },
            {
              icon: '⚡',
              title: 'Priority Scoring',
              description: 'Dynamic prioritization based on severity, location sensitivity, and urgency'
            }
          ].map((feature, i) => (
            <div key={i} className="card text-center hover:bg-slate-700 transition">
              <div className="text-5xl mb-4">{feature.icon}</div>
              <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
              <p className="text-slate-400">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Stats Section */}
      <div className="bg-secondary border-y border-slate-700 py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 text-center">
            {[
              { number: '2,348', label: 'Issues Reported' },
              { number: '89%', label: 'Resolution Rate' },
              { number: '24hrs', label: 'Avg Resolution' },
              { number: '12', label: 'Departments' }
            ].map((stat, i) => (
              <div key={i}>
                <div className="text-4xl font-bold text-accent">{stat.number}</div>
                <div className="text-slate-400 mt-2">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-5xl mx-auto px-6 py-20 text-center">
        <h2 className="text-3xl font-bold text-white mb-6">Ready to Make a Difference?</h2>
        {isAuthenticated ? (
          <button onClick={() => navigate(dashboardLink())} className="btn-primary text-lg px-8 py-3">
            Go to Dashboard
          </button>
        ) : (
          <div className="flex flex-wrap gap-4 justify-center">
            <Link to="/register" className="btn-primary text-lg px-8 py-3">
              Join City Watch Today
            </Link>
            <Link to="/login" className="btn-secondary text-lg px-8 py-3">
              Sign In
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
