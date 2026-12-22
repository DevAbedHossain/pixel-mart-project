# PixelMart – Assignment Requirements (Original Brief)

> **Status:** Brief received 2026-12-22 from the project owner. Text below is reproduced as provided.
> This file is the single source of truth: every requirement in [docs/](../docs/) must trace back to a section here.

---

Assignment-10_CAT_0006
Explanation Video:B14-A10-C006.mp4―
Assignment - 10 Requirement

Dear Candidates,
We are pleased to inform you that you have successfully passed the first round of the selection process!! 🎉 
Your application and skills have impressed us, and we are excited to move forward with you in the next stages. We are excited to have you explore this opportunity with us. This project is designed to assess your skills, creativity, and problem-solving abilities. It will help us understand how you approach challenges and your ability to deliver high-quality solutions.
Project Name: PixelMart – Digital Product Marketplace
Project Overview and Discussion
PixelMart is a multi-vendor digital marketplace where independent creators can publish and sell digital products, while customers can discover, purchase, and securely download those products. The marketplace will support website templates, UI kits, source-code packages, graphics, illustrations, e-books, presentation templates, and other downloadable creative assets.


Ensure the Following things to get 100% mark ( No mark will contain) 

Include at least 20 meaningful commits on the client side & 12 meaningful commits on the server side with descriptive messages.
Include a README file with the project name, purpose, live URL, key features, and any npm packages you have used.
Secure Frontend configuration keys using environment variables.
Secure your MongoDB credentials using the environment variable.
Create a design that encourages recruiters. Color contrast should please the eye & ensure that the website has proper alignment, space, and the website does not express gobindo design. 
If we found your project similar to any project of your module / conceptual / assignment. You will get 0  and may miss the chance of any upcoming reward. 
Deployment Guideline
If your Deployment is not okay you will get 0 and may miss the chance of our upcoming rewards. 
Ensure that your server is working perfectly on production and not throwing any CORS / 404 / 504 Errors.  
Ensure that your Live Link is working perfectly and that it is not showing errors on Landing in your system.  
⚠️ ensure that the page doesn't throw any error on reloading from any routes.  
⚠️ Logged in User must not  redirect to Login on reloading any private route 


Layout & Page Structure
The main content area must be dynamic and updated according to route changes. Use a consistent application shell with Header, Dynamic Content, and Footer for public pages. Dashboard pages may use a separate dashboard shell.
Navbar
The navbar must contain:
PixelMart logo and website name
Home
Explore Products
Become a Seller
Login and Register for guests
Dashboard link for authenticated users, based on role
Logout for authenticated users
Footer
Website logo and short description
Quick navigation links 
Contact information and social links
Privacy Policy and Terms & Conditions
Copyright information
Required Pages
Public pages: Home, Explore Products, Product Details, Become a Seller, About, Contact, Login, Register, Privacy Policy and Terms & Conditions.
Protected/shared pages: Profile, Checkout, Payment Success, Payment Failed, Payment Cancelled, Unauthorized, and Not Found.
Dashboard pages must be protected and must render only the navigation and data allowed for the authenticated role.
Authentication System
User Registration
Use Better Auth with the MongoDB Adapter for email and password-based registration.
Registration fields: Name, Email, Profile Photo (direct image link or imgbb upload), and Password.
New users must receive the Buyer role by default.
Validate all required fields and password strength.
Passwords must contain at least one uppercase letter, one lowercase letter, and at least 6 characters.
Show clear error messages or toast notifications if validation requirements are not fulfilled.
Show a success toast or SweetAlert after successful registration.
Provide a link to the Login page.
User Login
Allow users to log in using their registered email and password.
Implement Google social login if supported by the chosen Better Auth configuration.
Google registrations must receive the Buyer role by default.
Maintain authentication after page reloads and correctly handle expired sessions.
Redirect authenticated users to the dashboard appropriate to their role.
Provide a link to the Register page.
Role-Based Access Control (RBAC)
There must be exactly three stakeholder roles:
Admin - manages the platform and has administrative access.
Seller - manages their own products and seller-related sales information.
Buyer - browses, purchases, and reviews products.
Implement server-side role and ownership checks for protected routes and API endpoints.
Users must never be able to grant themselves Admin or Seller permissions through registration, profile updates, or manipulated API requests.


💡Don't implement email verification or the forget password method, as it will inconvenience the examiner. If you want, you can add these after receiving the assignment result.


Home Page (Public Route)
Navbar
Follow the navbar requirements described in the Layout & Page Structure section. Show role-aware dashboard access when a user is logged in.
Hero / Banner Section
Create a marketplace-focused hero area that introduces a platform for discovering and purchasing digital resources.
Include a search field that supports searching by product name, creator, software, or digital asset type.
Include a clear CTA that navigates users to the Explore Products page.
Add a visual preview of different digital asset types instead of using a generic marketplace banner.
Search:
Implement a reusable search component in the Hero/Banner section.
Search products by name, description, and relevant tags.
On search submission, redirect users to the Explore Products page with the keyword in the URL.
Automatically display matching products on the Explore Products page.
Allow users to modify their search directly from that page.
Show a proper empty state when no products match.


Featured Products Section
Display 6 approved products dynamically using a MongoDB limit.
Each product card must show a thumbnail, name, category, price, discount price (if available), seller name, and rating.
The View Details button must navigate to the Product Details page. Guests may view public product details; purchasing requires login.
Trending Products Section
Display approved products based on a meaningful popularity metric, such as totalSales.
Featured Creators Section
Display selected Sellers with profile image, display name, and published product count.
Why Choose PixelMart Section
Explain secure purchases, instant downloads, creator-friendly selling tools, and transparent product information.
Customer Reviews Section
Display at least 4 genuine product reviews dynamically.
Show reviewer name, rating, comment, and associated product.
Extra Sections
Add at least 2 relevant sections, such as Recently Added Products, How It Works, Best-Selling Assets, or Become a Seller.
Animation Requirement
Implement animations using Framer Motion / Motion.
Add smooth transitions when sections enter the viewport.
Include subtle hover animations on cards and buttons.
Avoid excessive animations that negatively affect usability.
Product Details Page (Public Route; Purchase Requires Login)
Display complete information about a selected approved digital product.
Product Information
Product name and category
Full description and short description
Thumbnail and preview images
Price and discount price, if available
Seller name and public profile link
Rating and verified customer reviews
File type and file size
Tags and last-updated information, if available
Purchase Product
Display clear Buy Now / Add to Cart actions on the Product Details page.
Redirect guests to the Login page when they attempt to purchase a product.
After successful login, redirect users back to their intended product or checkout flow.
Allow logged-in Buyers to add products to their cart and proceed to checkout.
Display an order summary before payment, including Subtotal, Applicable Discount, and Final Amount.
Product Reviews
Display reviews submitted by verified purchasers.
Allow eligible Buyers to submit one review per purchased product.
Allow Buyers to update or delete their own reviews.
Do not allow Sellers to review their own products.
Ensure only eligible Buyers can submit reviews.
Explore Products Page (Public Route)
Display all approved products in a responsive grid layout. Use consistent product card dimensions and image aspect ratios.
Each Product Card Must Display
Product thumbnail
Product name
Category
Price and discount price, if available
Seller name
Average rating
View Details button
Filters
Filter by category.
Filter by minimum and maximum price.
Filter by rating.
Filter by file type.
Sorting
Price: Low to High.
Price: High to Low.
Recently Added.
Best Selling / Most Popular.
Search, filtering, sorting, and pagination must be implemented on the backend and must work together. Only approved products should be returned to public users.


Become a Seller (Private)
Logged-in Buyers can access a Become a Seller page and submit a seller application.
Application form should include Store Name, Store Description, and other necessary information.
Users can check their application status: Pending, Approved, or Rejected.
Admin can review applications from the Admin Dashboard and Approve or Reject them.
Once approved, the user's role will automatically change from Buyer to Seller.
Users with pending or rejected applications cannot access Seller Dashboard features.


Dashboard Layout and Role-Specific Requirements
Each role must have a dedicated dashboard layout with a responsive sidebar, top navigation, user profile section, page title, and clear navigation. Dashboard cards, tables, and charts must use real database data.
A. Buyer Dashboard (Private Route)
Base route: /dashboard/buyer
Dashboard Overview
Display total purchases, total amount spent, number of downloadable products, and total reviews.
Show recent purchases and recently accessed downloads.
Calculate all statistics dynamically based on the logged-in Buyer's own data.
My Purchases — /dashboard/buyer/purchases
Display the logged-in Buyer's orders in a table.
Show Order ID, Purchase Date, Purchased Products, Total Amount, Payment Status, and Order Status.
Allow Buyers to view order details and transaction information.
Buyers must only access their own orders.
My Reviews — /dashboard/buyer/reviews
Display reviews submitted by the logged-in Buyer.
Allow eligible Buyers to create, update, and delete their own reviews.
Only allow reviews for successfully purchased products.
Profile — /dashboard/buyer/profile
Display Name, Email, Profile Image, Phone, and Bio.
Allow Buyers to update permitted profile information.
Role and account status must not be editable by the user.
B. Seller Dashboard (Private Route)
Base route: /dashboard/seller
Dashboard Overview
Display total products, approved products, pending products, and rejected products.
Show total sales, estimated earnings, and average product rating.
Display monthly sales and earnings statistics using charts.
Show a list of best-selling products.
Calculate all statistics dynamically using the logged-in Seller's own product and order data.
Do not use hardcoded or dummy data for dashboard statistics and charts.
Add Product — /dashboard/seller/products/add
Sellers can submit a new digital product for Admin approval.
Required fields:
Product Name
Category (dropdown populated from active categories)
Short Description
Full Description
Thumbnail Image
Preview Images
Digital Product File
Regular Price
Discount Price (optional)
Tags
File Type
File Size
Validate required fields, permitted file types, and file size.
New products must be saved with Pending status.
The product file must be stored privately. Save a storage key or identifier in MongoDB.
Sellers must not be able to approve their own products.
My Products — /dashboard/seller/products
Display only products created by the logged-in Seller in a table.
Show Product Name, Category, Price, Sales, Rating, Status, and Created Date.
Allow Sellers to View Details, Update, and Delete / Archive their own products.
Display the Admin rejection reason for rejected products.
Updating important product information may return the product status to Pending for re-approval.
Sales — /dashboard/seller/sales
Display order items associated with the logged-in Seller's products.
Show Order ID, Product, Purchase Date, Quantity, Gross Sale, Commission, and Net Earnings.
Ensure Sellers can only access sales information related to their own products.
Calculate sales information based on successfully paid orders.
Earnings — /dashboard/seller/earnings
Display total gross sales, platform commission, and estimated net earnings.
Calculate platform commission as 10% of each successful product sale.
Calculate Seller net earnings as 90% of each successful product sale.
Display earnings history based on verified paid orders.
Automated bank payouts are not required; only earnings calculation and reporting are required.
Reviews — /dashboard/seller/reviews
Display reviews for the Seller's own products.
Allow filtering by product and rating. Sellers cannot edit or delete customer reviews.
Seller Profile — /dashboard/seller/profile
Allow the Seller to update permitted profile fields, profile image, bio, and contact information.
Display the Seller's public profile and approved product listings.
C. Admin Dashboard (Private Route)
Base route: /dashboard/admin
Dashboard Overview
Display total users, total Sellers, total Buyers, total products, pending approvals, total orders, and verified gross revenue.
Show monthly sales and revenue statistics using charts.
Display user registration statistics.
Show product category distribution using charts.
Calculate all statistics dynamically from actual database records.
Do not use hardcoded or dummy data for dashboard statistics and charts.
User Management — /dashboard/admin/users
Display registered users in a table.
Columns: Name, Email, Role, Account Status, and Registration Date.
Actions: View Details, Change Role (within the three allowed roles), Block, and Unblock.
When an Admin blocks a user, that user must lose access to all platform activities, including purchasing products, selling products, uploading products, and accessing protected dashboard features.
Blocked users cannot perform any authenticated actions until an Admin unblocks their account.
Prevent accidental removal or demotion of the only active Admin account.


Seller Applications — /dashboard/admin/sellers
Display users who have submitted Seller applications.
Allow Admins to review application information.
Allow Admins to Approve or Reject Seller Applications.
Automatically update the user's role to Seller after approval.
Only approved users can access Seller Dashboard features.
Product Management — /dashboard/admin/products
Display all products, including Pending, Approved, Rejected, and Archived products.
Show Product Name, Seller, Category, Price, Status, and Submission Date.
Allow Admins to View, Approve, Reject, Archive, and Delete products.
Require a rejection reason when rejecting a product.
Display the rejection reason to the respective Seller.
Order Management — /dashboard/admin/orders
Display all orders with Buyer information, purchased products, total amount, order status, and order date.
Allow searching by Order ID or Buyer Email.
Allow filtering orders by status.
Allow Admins to view order details and monitor order activities.
Admins must not manually mark unverified orders as paid.
Payment Management — /dashboard/admin/payments
Display Transaction ID, Order ID, Buyer, Payment Gateway, Amount, Payment Status, and Validation Date.
Allow searching by Transaction ID.
Allow filtering payments by status.
Display payment gateway validation details for support and auditing.
Never expose sensitive payment information.
Review Management — /dashboard/admin/reviews
Display all customer reviews with associated product information.
Show Reviewer Name, Product Name, Rating, Comment, and Review Date.
Allow Admins to remove reviews that violate platform rules.
Require an appropriate moderation reason when removing a review.
Payment System (SSLCommerz / Stripe)
Integrate either SSLCommerz or Stripe. The payment process must be initiated and verified by the Express backend.
AI Integration (Mandatory)
Implement an AI-powered product recommendation system as part of the PixelMart application.
Requirements:
Implement an AI-powered system that helps users discover relevant digital products.
Integrate an AI API through the Express backend.
Generate product recommendations based on user queries and available marketplace product data.
Display loading indicators while waiting for AI responses.
Handle API errors gracefully and provide appropriate feedback.
Secure AI API keys using backend environment variables.
Note: Students are free to decide how to implement the AI-powered product recommendation system based on what they have learned. No specific AI model or additional features are required.


Additional 
Add Requirement for Loading Page 
Add Requirement for Error Page
Other requirements 
 
UI Design Requirements: 

Unique Design: First, decide what kind of website you want to make. Then, search online or check out websites like ThemeForest to get ideas for the design. But remember, your website idea shouldn't be similar to any projects you've done before or to any examples in our modules or conceptual sessions.
You can also look for free resources on blogs to help with your website. 

Keep the main heading style (font, size, color) consistent across all sections.

Keep paragraph spacing balanced and text easily readable.
Maintain uniform image sizes and spacing.
     4.   Use the same button style as on the home page.
Ensure good spacing and proper alignment.
Navbar, Keep the heading/logo same style and size as on the home page.
Use a grid layout with equal image sizes.
Keep all cards equal height and width (especially in services, projects, or products section)
Use the new X logo instead of the old Twitter bird to match the latest rebrand
Responsiveness: Make it responsive for all devices, including mobile, tablet, and desktop views. 
Dashboard UI Requirements: 
Responsive design for mobile and tablet screens
Consistent color theme
Full-width dashboard
Charts and graphs for quick data visualization
User profile section

Resources: 
https://uiverse.io/ 
https://devmeetsdevs.com/ 
https://bootcamp.uxdesign.cc/free-images-and-resources-collection-for-website-c77f2fc46ce5 
https://themeforest.net/?srsltid=AfmBOopTj6PNz51iuV2YJXUtBP8nt19_zT5LG2dToAjIHQqzNCzregn0 
https://codecanyon.net/?srsltid=AfmBOooRoUfeK7lOROpchCuA4hPVj5P9WRmtDQJ9K0E6Yhf4VTrHhXKt
Challenge Requirements (Maximum 4 Challenges)
Challenge 1: Server-Side Search and Filtering and Sorting
Implement dynamic search by product name, description, and tags.
Filter products by category, price range, rating, and file type.
Search and filters must work together through URL query parameters.
Fetch matching results dynamically from MongoDB.
Implement sorting by:
Price: Low to High
Price: High to Low
Recently Added
Best Selling
Sorting must work together with search and filters.
Handle sorting on the backend.
Challenge 2: Pagination
Implement pagination on at least 2 pages.
Allow users to navigate between pages.
Return total result count, current page, total pages, and page size from the backend.
Pagination must work correctly with search, filters, and sorting.
Challenge 3: MongoDB Aggregation and Database Optimization
Implement MongoDB Aggregation Pipeline to generate dynamic dashboard statistics.
Use aggregation to calculate total sales, revenue, average ratings, and product performance.
Optimize database queries using appropriate MongoDB indexes.
Identify frequently queried fields and create suitable indexes.
Use MongoDB aggregation instead of fetching all documents and calculating statistics on the client side.
Challenge 4: JWT Verification and Role-Based Middleware
Secure Express API routes by verifying the JWT/session token issued through Better Auth.
Implement reusable middleware such as verifyToken, verifyAdmin, verifySeller, and verifyBuyer.
Extract authenticated user identity and role from a verified token/session; never trust client-provided user IDs or roles.
Verify role and resource ownership for protected operations.
Handle missing, invalid, and expired tokens with appropriate HTTP status codes.
Document how Better Auth authentication is verified by the Express backend.



Tech Stack: 
FrontEnd: 
Next JS(APP Router) 
Hero UI/Daisy UI/ ShadCn UI 
TypeScript/ JavaScript 

Authentication & Authorization: 
BetterAuth 
MongoDB Adapter 
JWT with Role Based Authentication

Backend: 
Express JS 
MongoDB 
TypeScript/ JavaScript
modular pattern

Payment Method: 
Stripe/SSLCommerz

What to Submit
Admin Email: 
Admin Password: 
Live Site Link : 
Github Repository ( server ) : 
Github Repository ( client  ) : 
Optional Requirements
Implement at least 2–5 optional requirements if you want to differentiate your project. The following features are suggestions:
Optional 1: Wishlist
Buyers can add approved products to a wishlist, view saved products, and remove them.
Prevent duplicate wishlist entries. The mandatory six-collection design must remain unchanged; an embedded user field may be used.
Optional 2: Product Comparison
Allow Buyers to compare up to three products.
Compare price, category, file type, ratings, and other relevant product details.
Optional 3: Coupon and Discount System
Admin can create coupons with expiry dates, usage limits, and discount rules.
Validate coupons on the backend during checkout and prevent invalid or repeated usage.
Keep the required collection count unchanged; coupon data may be embedded in an appropriate existing document for this assignment.
Optional 4: Seller Verification
Sellers can submit verification information.
Admin can approve or reject verification requests.
Display a verified badge on approved Seller profiles.
Optional 5: Product Update Notifications
Notify Buyers when a purchased product receives a meaningful update, where applicable.
Display update information in the Buyer's purchase/download area.
