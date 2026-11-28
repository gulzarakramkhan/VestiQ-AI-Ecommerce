import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api from "../utils/api";
import "./Checkout.css";

function Checkout() {
  const navigate = useNavigate();

  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);

  const [shippingAddress, setShippingAddress] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [paymentMode, setPaymentMode] = useState("COD");

  // =====================================
  // GET CART
  // =====================================

  async function getCart() {
    try {
      setLoading(true);

      const response = await api.get("/products/cart");

      const res = response.data;

      console.log("Cart Response:", res);

      if (res.success) {
        setCartItems(res.data || []);
      } else {
        setCartItems([]);
      }
    } catch (error) {
      console.log("Get Cart Error:", error);

      if (error.response?.status === 401) {
        toast.error("Please login first");
        navigate("/login");
      } else {
        toast.error(
          error.response?.data?.message ||
            "Failed to load cart"
        );
      }
    } finally {
      setLoading(false);
    }
  }

  // =====================================
  // LOAD CART
  // =====================================

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    getCart();
  }, []);

  // =====================================
  // CALCULATE TOTAL
  // =====================================

  const totalAmount = cartItems.reduce(
    (total, item) => {
      const price = Number(
        item.productId?.price || 0
      );

      const quantity = Number(
        item.quantity || 1
      );

      return total + price * quantity;
    },
    0
  );

  // =====================================
  // PLACE ORDER
  // =====================================

  async function handlePlaceOrder() {
    // -------------------------------------
    // CART VALIDATION
    // -------------------------------------

    if (cartItems.length === 0) {
      toast.error("Your cart is empty");
      navigate("/cart");
      return;
    }

    // -------------------------------------
    // ADDRESS VALIDATION
    // -------------------------------------

    const address = String(
      shippingAddress || ""
    ).trim();

    if (!address) {
      toast.error("Please enter shipping address");
      return;
    }

    // -------------------------------------
    // CONTACT VALIDATION
    // -------------------------------------

    const contact = String(
      contactNumber ?? ""
    ).trim();

    if (!contact) {
      toast.error("Please enter contact number");
      return;
    }

    if (!/^[0-9]{10}$/.test(contact)) {
      toast.error(
        "Please enter a valid 10 digit contact number"
      );
      return;
    }

    // -------------------------------------
    // PAYMENT VALIDATION
    // -------------------------------------

    if (!paymentMode) {
      toast.error("Please select payment mode");
      return;
    }

    try {
      setPlacingOrder(true);

      // -------------------------------------
      // CREATE ORDER ITEMS
      // -------------------------------------

      const orderItems = cartItems.map(
        (item) => ({
          productId:
            item.productId?._id,

          quantity:
            Number(item.quantity || 1),

          variant:
            item.variant || {},
        })
      );

      // Check invalid products
      const invalidProduct = orderItems.some(
        (item) => !item.productId
      );

      if (invalidProduct) {
        toast.error(
          "Some product information is missing"
        );
        return;
      }

      // -------------------------------------
      // ORDER DATA
      // -------------------------------------

      const orderData = {
        items: orderItems,

        shippingAddress: address,

        contactNumber: contact,

        totalOrderValue: totalAmount,

        // IMPORTANT
        // Backend field name is paymentMode
        paymentMode: paymentMode,

        paymentStatus: "pending",
      };

      console.log(
        "Sending Order Data:",
        orderData
      );

      // -------------------------------------
      // API CALL
      // -------------------------------------

      const response = await api.post(
        "/orders",
        orderData
      );

      const res = response.data;

      console.log(
        "Order Response:",
        res
      );

      // -------------------------------------
      // SUCCESS
      // -------------------------------------

      if (res.success) {
        toast.success(
          "Order Placed Successfully!"
        );

        // Local cart empty
        setCartItems([]);

        // Home page
        navigate("/");
      } else {
        toast.error(
          res.message ||
            "Failed to place order"
        );
      }
    } catch (error) {
      console.log(
        "Place Order Error:",
        error
      );

      console.log(
        "Backend Error:",
        error.response?.data
      );

      toast.error(
        error.response?.data?.message ||
          "Failed to place order"
      );
    } finally {
      setPlacingOrder(false);
    }
  }

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <section className="checkout">
        <div className="checkoutContainer">
          <div className="checkoutLoading">
            Loading checkout...
          </div>
        </div>
      </section>
    );
  }

  // =====================================
  // EMPTY CART
  // =====================================

  if (cartItems.length === 0) {
    return (
      <section className="checkout">
        <div className="checkoutContainer">
          <div className="checkoutError">
            <h2>Your Cart is Empty</h2>

            <p>
              Please add products before
              placing an order.
            </p>

            <button
              type="button"
              onClick={() =>
                navigate("/products")
              }
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </section>
    );
  }

  // =====================================
  // CHECKOUT PAGE
  // =====================================

  return (
    <section className="checkout">

      <div className="checkoutContainer">

        {/* =================================
            LEFT SIDE
        ================================= */}

        <div className="checkoutLeft">

          <h2>Checkout</h2>

          {/* SHIPPING ADDRESS */}

          <div className="formGroup">

            <label>
              Shipping Address
            </label>

            <textarea
              rows="4"
              placeholder="Enter your complete shipping address"
              value={shippingAddress}
              onChange={(e) =>
                setShippingAddress(
                  e.target.value
                )
              }
            />

          </div>

          {/* CONTACT NUMBER */}

          <div className="formGroup">

            <label>
              Contact Number
            </label>

            <input
              type="tel"
              inputMode="numeric"
              placeholder="Enter 10 digit contact number"
              value={contactNumber}
              maxLength={10}
              onChange={(e) => {

                const value =
                  e.target.value.replace(
                    /\D/g,
                    ""
                  );

                setContactNumber(value);
              }}
            />

          </div>

          {/* PAYMENT MODE */}

          <div className="formGroup">

            <label>
              Payment Mode
            </label>

            <div className="paymentOptions">

              {/* COD */}

              <label>
                <input
                  type="radio"
                  name="paymentMode"
                  value="COD"
                  checked={
                    paymentMode === "COD"
                  }
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value
                    )
                  }
                />

                <span>
                  Cash on Delivery
                </span>
              </label>

              {/* UPI */}

              <label>
                <input
                  type="radio"
                  name="paymentMode"
                  value="UPI"
                  checked={
                    paymentMode === "UPI"
                  }
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value
                    )
                  }
                />

                <span>
                  UPI
                </span>
              </label>

              {/* CARD */}

              <label>
                <input
                  type="radio"
                  name="paymentMode"
                  value="Card"
                  checked={
                    paymentMode === "Card"
                  }
                  onChange={(e) =>
                    setPaymentMode(
                      e.target.value
                    )
                  }
                />

                <span>
                  Card
                </span>
              </label>

            </div>

          </div>

        </div>

        {/* =================================
            RIGHT SIDE
        ================================= */}

        <div className="checkoutRight">

          <h2>
            Order Summary
          </h2>

          {/* CART PRODUCTS */}

          {cartItems.map((item) => {

            const product =
              item.productId;

            if (!product) {
              return null;
            }

            const price = Number(
              product.price || 0
            );

            const quantity = Number(
              item.quantity || 1
            );

            const itemTotal =
              price * quantity;

            return (
              <div
                className="summaryItem"
                key={product._id}
              >

                <div>
                  <h4>
                    {product.title}
                  </h4>

                  <p>
                    Qty: {quantity}
                  </p>
                </div>

                <h4>
                  ₹{" "}
                  {itemTotal.toLocaleString()}
                </h4>

              </div>
            );
          })}

          <hr />

          {/* TOTAL */}

          <div className="total">

            <h3>
              Total
            </h3>

            <h3>
              ₹{" "}
              {totalAmount.toLocaleString()}
            </h3>

          </div>

          {/* PLACE ORDER BUTTON */}

          <button
            className="placeOrderBtn"
            type="button"
            onClick={handlePlaceOrder}
            disabled={placingOrder}
          >
            {placingOrder
              ? "Placing Order..."
              : "Place Order"}
          </button>

        </div>

      </div>

    </section>
  );
}

export default Checkout;