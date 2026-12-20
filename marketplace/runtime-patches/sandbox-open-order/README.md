# Sandbox direct payment recovery

Runtime source fe17362c4ab8f250150c0283aab0c1d9ab65c193 (base d0ecc3571a46e074b1503caeb6de12c48089e154). Hosted payment links can create draft orders; direct API tests now create a separate open order and keep the hosted order ID for audit. Existing canceled test payment must be confirmed before retrying. Hosted link creation and simulated API payment are separately tested. Production charging remains disabled; real hosted production checkout has not been tested.
