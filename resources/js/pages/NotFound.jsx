export default function NotFound() {
    return (
        <div className="container text-center p-5">
            <h1 className="display-1 text-muted">404</h1>
            <h3>Page Not Found</h3>
            <p>The page you are looking for does not exist.</p>
            <a href="/app/dashboard" className="btn btn-primary">Go to Dashboard</a>
        </div>
    );
}
