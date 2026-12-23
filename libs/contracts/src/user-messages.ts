export interface UserData {
  userId: string;
  email: string;
  name: string;
}

export interface OrganizerRequestReviewedData {
  userId: string;
  decision: 'APPROVED' | 'REJECTED';
  reason: string | null;
}
