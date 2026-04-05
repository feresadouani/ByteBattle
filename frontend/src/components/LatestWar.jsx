import favicon from '../assets/img/favicon.png';
import warLogo1 from '../assets/img/war_logo_1.png';
import warLogo2 from '../assets/img/war_logo_2.png';

const warItems = [
  { date: '27 june 2020', title: 'Open War chalange' },
  { date: '27 june 2020', title: 'Open War chalange' },
  { date: '27 june 2020', title: 'Open War chalange' },
  { date: '27 june 2020', title: 'Open War chalange' },
];

export default function LatestWar() {
  return (
    <section className="Latest_War">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-8">
            <div className="section_tittle text-center">
              <h2>Latest War Fight</h2>
            </div>
          </div>
        </div>
        <div className="row justify-content-center align-items-center">
          <div className="col-lg-12">
            <div className="Latest_War_text">
              <div className="row justify-content-center align-items-center h-100">
                <div className="col-lg-6">
                  <div className="single_war_text text-center">
                    <img src={favicon} alt="" loading="lazy" decoding="async" />
                    <h4>Open War chalange</h4>
                    <p>27 june , 2020</p>
                    <a href="#">view fight</a>
                    <div className="war_text_item d-flex justify-content-around align-items-center">
                      <img src={warLogo1} alt="" loading="lazy" decoding="async" />
                      <h2>190<span>vs</span>189</h2>
                      <img src={warLogo2} alt="" loading="lazy" decoding="async" />
                    </div>
                  </div>
                </div>
              </div>
              <a href="#" className="btn_2">Watch Tutorial</a>
            </div>
          </div>
          <div className="col-lg-6">
            <div className="latest_war_list">
              {warItems.map((item, i) => (
                <div key={i} className="single_war_text">
                  <div className="war_text_item d-flex justify-content-around align-items-center">
                    <img src={warLogo1} alt="" loading="lazy" decoding="async" />
                    <h2>190<span>vs</span>189</h2>
                    <img src={warLogo2} alt="" loading="lazy" decoding="async" />
                    <div className="war_date">
                      <a href="#">{item.date}</a>
                      <p>{item.title}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="col-lg-6">
            <div className="Latest_War_text Latest_War_bg_1">
              <div className="row justify-content-center align-items-center h-100">
                <div className="col-lg-6">
                  <div className="single_war_text text-center">
                    <img src={favicon} alt="" loading="lazy" decoding="async" />
                    <h4>Open War chalange</h4>
                    <p>27 june , 2020</p>
                    <a href="#">view fight</a>
                    <div className="war_text_item d-flex justify-content-around align-items-center">
                      <img src={warLogo1} alt="" loading="lazy" decoding="async" />
                      <h2>190<span>vs</span>189</h2>
                      <img src={warLogo2} alt="" loading="lazy" decoding="async" />
                    </div>
                  </div>
                </div>
              </div>
              <a href="#" className="btn_2">Watch Tutorial</a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
