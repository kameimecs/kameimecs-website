
const APPS_SCRIPT_URL =
  "https://script.google.com/macros/s/AKfycbx6LVPeIvty2ccQWYRYs5tcHVp9XVOqxYslls-QmIyuUiuoAmUqowAg92CzcpeOlU3gAw/exec";

export async function onRequestPost(context) {
  try {
    const request = await context.request.json();

    const allowedActions = [
      "getRegistrationConfig",
      "preparePayments",
      "getPaymentStatus",
      "submitRegistration",
      "adminLogin",
      "adminLogout",
      "getAdminFeeFieldState",
      "adminCreateInvitation",
      "adminSavePaymentLink"
    ];

    if (!request || !allowedActions.includes(request.action)) {
      return Response.json(
        { success: false, error: "Invalid API action." },
        { status: 400 }
      );
    }

    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(request),
      redirect: "follow"
    });

    const responseText = await response.text();

    let result;

    try {
      result = JSON.parse(responseText);
    } catch (error) {
      throw new Error(
        "Apps Script returned an invalid response. HTTP " +
        response.status
      );
    }

    return Response.json(result, {
      status: 200
    });

  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error.message || "API request failed."
      },
      { status: 500 }
    );
  }
}
