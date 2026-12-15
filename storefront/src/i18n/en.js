// English text for the cart, checkout, quick checkout and order confirmation.
// {name} placeholders are filled in by t(). Keys ending in _one / _other are picked by the `count` value.
export default {
  // common
  continue_shopping: 'Continue shopping',
  try_again: 'Try again',
  close: 'Close',
  apply: 'Apply',
  language_label: 'Language',

  // checkout page
  checkout: 'Checkout',
  checkout_empty_text: 'Add a product to your cart before checking out.',
  checkout_load_error_title: 'Could not load checkout',
  checkout_load_error_text: 'Please check your connection and try again.',
  placing_order_aria: 'Placing your order',
  loading_checkout: 'Loading checkout',
  delivery_details: 'Delivery details',
  order_summary: 'Order summary',
  cart_empty_title: 'Your cart is empty',

  // form fields
  field_full_name: 'Full name',
  ph_full_name: 'Your full name',
  field_phone: 'Phone number',
  field_email: 'Email',
  field_address: 'Address',
  ph_address: 'House, road, area',
  field_city: 'City',
  ph_city: 'e.g. Dhaka',
  field_postal: 'Postal code',
  field_zone: 'Delivery zone',
  choose_zone: 'Choose a zone',
  field_weight: 'Weight (kg)',
  field_notes: 'Order notes',
  ph_notes: 'Anything we should know about your delivery?',

  // payment
  payment_method: 'Payment method',
  pay_cod: 'Cash on delivery',
  pay_bkash: 'bKash',
  pay_nagad: 'Nagad',
  pay_rocket: 'Rocket',
  pay_upay: 'Upay',
  pay_card: 'Card',
  pay_bank: 'Bank transfer',

  // coupon
  coupon_open: 'Have a coupon code?',
  coupon_hide: 'Hide coupon code',
  coupon_placeholder: 'Coupon code',
  coupon_applied: 'applied',
  coupon_remove: 'Remove coupon',

  // terms
  terms_before: 'I agree to the',
  terms_link: 'Terms and Conditions',
  terms_after: '',
  err_agree_terms: 'Please agree to the Terms and Conditions to place your order.',

  // totals
  subtotal: 'Subtotal',
  subtotal_items_one: 'Subtotal ({count} item)',
  subtotal_items_other: 'Subtotal ({count} items)',
  discount: 'Discount',
  shipping: 'Shipping',
  free: 'Free',
  total: 'Total',
  add_for_free: 'Add {amount} more for free delivery.',

  // place order
  place_order: 'Place order',
  placing_order: 'Placing your order…',
  remove_unavailable: 'Remove the unavailable items from your cart to continue.',

  // two accounts dialog
  conflict_title: 'We found two accounts',
  conflict_text: 'Your phone number and your email{masked} belong to different customer accounts. Which one should this order go to?',
  conflict_phone: 'Use the account of my phone number',
  conflict_email: 'Use the account of my email',
  conflict_new: 'Create a new account',
  cancel: 'Cancel',

  // messages
  msg_cart_empty: 'Your cart is empty.',
  msg_fix_coupon: 'Please fix or remove the coupon code before placing your order.',
  msg_price_changed: 'The total changed. Please check the updated prices and place your order again.',
  error_generic: 'Something went wrong. Please try again.',
  error_network: 'Could not reach the store. Check your connection and try again.',

  // validation
  v_name_required: 'Name is required',
  v_required: '{label} is required',
  v_phone: 'Please enter a valid phone number (e.g. 01XXXXXXXXX).',
  v_email: 'Enter a valid email address',
  v_zone: 'Please choose a delivery zone',
  v_weight_invalid: 'Enter a valid weight in kg',
  v_payment: 'Choose a payment method',

  // cart page
  cart_title: 'Your cart',
  cart_empty_text: 'Add something you like and it will wait for you here.',
  delivery_calc_note: 'Delivery and coupons are calculated at checkout.',
  items_unavailable: 'Some items are unavailable. Remove them to continue.',
  quote_error: 'We could not refresh your prices. They will be checked again at checkout.',
  proceed_checkout: 'Proceed to checkout',

  // cart line
  qty_of: 'Quantity of {name}',
  qty_decrease: 'Decrease quantity',
  qty_increase: 'Increase quantity',
  remove_item: 'Remove {name}',

  // floating button and drawer
  fab_items_one: '{count} Item',
  fab_items_other: '{count} Items',
  fab_view_cart: 'View cart',
  fab_open_quick: 'Open quick checkout',
  shopping_cart: 'Shopping cart',
  cart_empty_short: 'Your cart is empty.',
  continue_shopping_arrow: 'Continue shopping →',
  remove_unavailable_short: 'Remove the unavailable items to continue.',
  view_full_cart: 'View full cart',
  prefer_full_form: 'Prefer the full form?',
  go_full_checkout: 'Go to full checkout →',

  // order confirmation
  os_title: 'Order confirmed',
  os_thanks: 'Thank you!',
  os_thanks_name: 'Thank you, {name}!',
  os_intro: 'Your order is confirmed and we are getting it ready. We will call you shortly if anything needs checking.',
  os_order_number: 'Order number',
  os_date: 'Date placed',
  os_copy: 'Copy',
  os_copied: 'Copied',
  os_copy_aria: 'Copy order number',
  os_paid: 'Paid',
  os_pay_on_delivery: 'Payment on delivery',
  os_items: 'Items ordered ({count})',
  os_delivery_to: 'Delivery to',
  os_payment: 'Payment',
  os_paid_full: 'Paid in full',
  os_pay_when_arrives: 'Pay {amount} when it arrives',
  os_note: 'Note: {note}',
  os_next: 'What happens next',
  os_step1_title: 'Order received',
  os_step1_text: 'Your order is safely in.',
  os_step2_title: 'We confirm it',
  os_step2_text: 'Our team may call you to confirm.',
  os_step3_title: 'Packed and shipped',
  os_step3_text: 'Your parcel is on its way.',
  os_step4_title: 'Delivered',
  os_step4_text: 'Pay on delivery or enjoy it already.',
  os_help_title: 'Need to change something?',
  os_help_text: 'Quote your order number {orderNumber} and we will help right away.',
  os_whatsapp_text: 'Hi, I just placed order {orderNumber}.',
  os_track: 'Track order',
  os_error_title: "We can't show this order here",
  os_error_text:
    'This link only works in the browser where the order was placed. You can still follow your order with Track order, using your order number or phone number.',
  os_loading: 'Loading your order',
  os_while_you_wait: 'While you wait',
  os_more_from: 'More from {name}',
  os_you_may_like: 'You may also like',
  os_more_aria: 'More to shop',
};