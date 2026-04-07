import { useEffect } from 'react';

function makeTimer() {
  const endTime = new Date('24 sep 2025 9:56:00 GMT+06:00');
  const endTimeSec = Date.parse(endTime) / 1000;
  const now = Date.parse(new Date()) / 1000;
  const timeLeft = endTimeSec - now;
  const days = Math.floor(timeLeft / 86400);
  let hours = Math.floor((timeLeft - days * 86400) / 3600);
  if (hours < 10) hours = '0' + hours;
  const daysEl = document.getElementById('days');
  const hoursEl = document.getElementById('hours');
  if (daysEl) daysEl.innerHTML = days + '<span>Days</span>';
  if (hoursEl) hoursEl.innerHTML = hours + '<span>Hours</span>';
}

export default function UpcomingWar() {
  useEffect(() => {
    makeTimer();
    const id = setInterval(makeTimer, 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <section className="upcomming_war">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="section_tittle text-center">
              <h2>Upcoming Fighter</h2>
            </div>
          </div>
        </div>
        <div className="upcomming_war_iner">
          <div className="row justify-content-center align-items-center h-100">
            <div className="col-10 col-sm-5 col-lg-3">
              <div className="upcomming_war_counter text-center">
                <h2>Dark Dragon</h2>
                <div id="timer" className="d-flex justify-content-between">
                  <div id="days" />
                  <div id="hours" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
