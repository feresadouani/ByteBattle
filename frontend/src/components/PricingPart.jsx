const plans = [
  { name: 'Silver Package', price: '$50.00' },
  { name: 'Silver Package', price: '$60.00' },
  { name: 'Silver Package', price: '$80.00' },
];

export default function PricingPart() {
  return (
    <section className="pricing_part padding_top">
      <div className="container">
        <div className="row justify-content-center">
          <div className="col-lg-6">
            <div className="section_tittle text-center">
              <h2>Pricing plans</h2>
            </div>
          </div>
        </div>
        <div className="row justify-content-center">
          {plans.map((plan, i) => (
            <div key={i} className="col-lg-3 col-sm-6">
              <div className="single_pricing_part">
                <p>{plan.name}</p>
                <h3>{plan.price}</h3>
                <ul>
                  <li>2GB Bandwidth</li>
                  <li>Two Account</li>
                  <li>15GB Storage</li>
                </ul>
                <a href="#" className="btn_2">
                  Choose Plane
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
