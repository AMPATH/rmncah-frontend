function MenteeAttention() {
  return (
    <section className="mentor-panel mentor-attention">
      <div className="mentor-panel__heading">
        <div>
          <h2>Mentees requiring attention</h2>
          <p>Follow-up, coaching and reassessment needs.</p>
        </div>

        <span className="mentor-panel__count">
          Unavailable
        </span>
      </div>

      <div className="mentor-empty" role="status">
        Mentee follow-up indicators are not currently available from the
        mentor API.
      </div>
    </section>
  )
}

export default MenteeAttention
