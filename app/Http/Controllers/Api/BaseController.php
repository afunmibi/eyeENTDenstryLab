<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;

class BaseController extends Controller
{
    public function sendResponse($data, string $message = 'Success', int $code = 200)
    {
        return response()->json([
            'success' => true,
            'message' => $message,
            'data' => $data,
        ], $code);
    }

    public function sendError(string $error, int $code = 400, $data = null)
    {
        $response = [
            'success' => false,
            'message' => $error,
        ];
        if ($data) {
            $response['data'] = $data;
        }
        return response()->json($response, $code);
    }
}
