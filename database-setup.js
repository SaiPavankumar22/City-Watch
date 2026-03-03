// MongoDB and database configuration for City Watch

// Users Collection
db.createCollection("users")
db.users.createIndex({ "email": 1 }, { unique: true })

// Complaints Collection
db.createCollection("complaints")
db.complaints.createIndex({ "tracking_id": 1 }, { unique: true })
db.complaints.createIndex({ "user_id": 1, "created_at": -1 })
db.complaints.createIndex({ "status": 1, "priority_score": -1 })
db.complaints.createIndex({ "department": 1 })
db.complaints.createIndex({ "created_at": -1 })
db.complaints.createIndex({ "location": "2dsphere" })

// Admin Logs Collection
db.createCollection("admin_logs")
db.admin_logs.createIndex({ "admin_id": 1, "created_at": -1 })
db.admin_logs.createIndex({ "complaint_id": 1 })
db.admin_logs.createIndex({ "action": 1 })

// Create sample admin user (password: admin123)
db.users.insertOne({
  email: "admin@citywatch.local",
  password: "$2b$12$.oVWZrOPzGvxXP4Y5GZrfOe4L7zF3J5K6L9M2N3O4",
  full_name: "Administrator",
  role: "admin",
  created_at: new Date(),
  updated_at: new Date()
})

// Create sample citizen user (password: citizen123)
db.users.insertOne({
  email: "citizen@citywatch.local",
  password: "$2b$12$.oVWZrOPzGvxXP4Y5GZrfOe4L7zF3J5K6L9M2N3O4",
  full_name: "Sample Citizen",
  role: "citizen",
  created_at: new Date(),
  updated_at: new Date()
})

// Create sample complaints for testing
db.complaints.insertMany([
  {
    tracking_id: "CIV-2024-TEST1",
    user_id: "user1",
    latitude: 28.7041,
    longitude: 77.1025,
    address: "123 Main Street, New Delhi",
    landmark: "Near India Gate",
    description: "Large pothole on the main road causing accidents",
    issue_type: "Pothole",
    severity: "High",
    risk_level: "High risk - Multiple accidents reported",
    department: "Roads & Transportation",
    priority_score: 8.5,
    duplicate_count: 2,
    ai_confidence: 0.95,
    suggested_action: "Immediate repair required",
    status: "In Progress",
    admin_notes: "Assigned to road maintenance team",
    created_at: new Date("2024-01-15"),
    updated_at: new Date("2024-01-16"),
    resolved_at: null,
    location: { type: "Point", coordinates: [77.1025, 28.7041] },
    linked_complaints: []
  },
  {
    tracking_id: "CIV-2024-TEST2",
    user_id: "user1",
    latitude: 28.6124,
    longitude: 77.2311,
    address: "456 Water Works Lane",
    landmark: "Near Municipal Office",
    description: "Water pipe leaking, wasting water and causing blockage",
    issue_type: "Water Leakage",
    severity: "Medium",
    risk_level: "Medium risk - Environmental concern",
    department: "Utilities & Water",
    priority_score: 5.2,
    duplicate_count: 0,
    ai_confidence: 0.88,
    suggested_action: "Schedule maintenance visit",
    status: "Assigned",
    admin_notes: "Assigned to utilities department",
    created_at: new Date("2024-01-16"),
    updated_at: new Date("2024-01-17"),
    resolved_at: null,
    location: { type: "Point", coordinates: [77.2311, 28.6124] },
    linked_complaints: []
  }
])

print("Database setup complete!")
print("Collections created and indexes built")
print("Sample data inserted")
