import clientLogo1 from '../assets/img/client_logo/client_logo_1.png';
import clientLogo2 from '../assets/img/client_logo/client_logo_2.png';
import clientLogo3 from '../assets/img/client_logo/client_logo_3.png';
import clientLogo4 from '../assets/img/client_logo/client_logo_4.png';
import clientLogo5 from '../assets/img/client_logo/client_logo_5.png';

const logos = [clientLogo1, clientLogo2, clientLogo3, clientLogo4, clientLogo5, clientLogo1, clientLogo2];

export default function ClientLogo() {
  return (
    <section className="client_logo">
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-12">
            <div className="client_logo_slider owl-carousel d-flex justify-content-between">
              {logos.map((src, i) => (
                <div key={i} className="single_client_logo">
                  <img src={src} alt="" loading="lazy" decoding="async" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
