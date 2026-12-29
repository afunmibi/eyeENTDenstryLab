<?php

namespace App\Http\Controllers\Api;

use App\Models\StaffMessage;
use App\Models\User;
use Illuminate\Http\Request;

class StaffMessageController extends BaseController
{
    public function index(Request $request)
    {
        $uid = $request->user()->id;
        $messages = StaffMessage::with(['sender:id,name,email', 'recipient:id,name,email'])
            ->where(function ($q) use ($uid) {
                $q->where('recipient_id', $uid)->orWhere('sender_id', $uid);
            })
            ->latest()
            ->paginate(30);

        return $this->sendResponse($messages, 'Messages retrieved successfully');
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'recipient_id' => 'required|integer',
            'subject' => 'required|string|max:255',
            'body' => 'required|string|max:5000',
        ]);

        if (!User::where('id', $validated['recipient_id'])->exists()) {
            return $this->sendError('Recipient not found in this clinic', 422);
        }

        $msg = StaffMessage::create([
            'sender_id' => $request->user()->id,
            'recipient_id' => $validated['recipient_id'],
            'subject' => $validated['subject'],
            'body' => $validated['body'],
        ]);

        return $this->sendResponse($msg->fresh(['sender:id,name,email', 'recipient:id,name,email']), 'Message sent', 201);
    }

    public function markRead(Request $request, $id)
    {
        $msg = StaffMessage::where('recipient_id', $request->user()->id)->find($id);
        if (!$msg) return $this->sendError('Message not found', 404);

        $msg->update(['read_at' => now()]);
        return $this->sendResponse($msg->fresh(['sender:id,name,email', 'recipient:id,name,email']), 'Message marked as read');
    }
}
