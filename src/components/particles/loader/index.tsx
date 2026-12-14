import logo from "@/assets/images/logo/logo.png";

const Loader = () => {
  return (
    <div
      className="erp-loader-overlay"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="erp-loader-card">
        <div className="erp-loader-orbit" aria-hidden>
          <span className="erp-loader-ring erp-loader-ring--outer" />
          <span className="erp-loader-ring erp-loader-ring--inner" />
          <span className="erp-loader-pulse" />
          <div className="erp-loader-logo-wrap">
            <img src={logo} alt="" className="erp-loader-logo" />
          </div>
        </div>
        <p className="erp-loader-label">
          Loading
          <span className="erp-loader-dots" aria-hidden>
            <i />
            <i />
            <i />
          </span>
        </p>
        <span className="sr-only">Loading Gharplans ERP</span>
      </div>
    </div>
  );
};

export default Loader;
