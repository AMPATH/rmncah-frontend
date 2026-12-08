function RecentActivity() {
  return (
    <section className="mentor-panel mentor-activity">
      <div className="mentor-panel__heading">
        <div>
          <h2>Recent activity</h2>
          <p>Your latest mentorship activities.</p>
        </div>
      </div>

      <div className="mentor-empty" role="status">
        Activity history is not currently available from the mentor API.
      </div>
    </section>
  )
}

export default RecentActivity
