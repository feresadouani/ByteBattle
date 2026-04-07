import liveStreams1 from '../assets/img/live_streams_1.png';
import liveStreams2 from '../assets/img/live_streams_2.png';

const streams = [liveStreams1, liveStreams2, liveStreams1, liveStreams2, liveStreams1, liveStreams2, liveStreams1, liveStreams2];
const youtubeUrl = 'https://www.youtube.com/watch?v=pBFQdxA-apI';

export default function LiveStreams() {
  return (
    <section className="live_stareams padding_bottom">
      <div className="container-fluid">
        <div className="row align-items-center justify-content-between">
          <div className="col-md-2 offset-lg-2 offset-sm-1">
            <div className="live_stareams_text">
              <h2>
                live <br /> stareams
              </h2>
              <div className="btn_1">install now</div>
            </div>
          </div>
          <div className="col-md-7 offset-sm-1">
            <div className="live_stareams_slide owl-carousel">
              {streams.map((img, i) => (
                <div key={i} className="live_stareams_slide_img">
                  <img src={img} alt="" loading="lazy" decoding="async" />
                  <div className="extends_video">
                    <a
                      className="video-play-button popup-youtube"
                      href={youtubeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="fas fa-play" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
